import { type Grupo, type Usuario, usuarioSchema } from "@prumo/shared";
import { App, Button, Form, Input, Modal, Select } from "antd";
import { Copy, Lock, ShieldCheck, Smartphone, UserCheck, Users, Zap } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { AvatarUsuario } from "../../components/AvatarUsuario.tsx";
import {
  colunasSituacao,
  EtiquetaTabela,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { gerarSenha } from "../../lib/senha.ts";
import { useSessao } from "../auth/api.ts";
import { useAcesso } from "../auth/permissoes.ts";
import { useGrupos, useSalvarUsuario, useUsuarios } from "./api.ts";
import { LISTA_GRUPOS } from "./GruposPage.tsx";
import estilos from "./usuarios.module.css";

const LISTA = "/configuracoes/usuarios";

/** A tabela pinta de cinza as linhas com `ativa: false`. */
type Linha = Usuario & { ativa: boolean };

/** Quem usa o Prumo: cada um com os próprios dados e o acesso que o grupo libera. */
export function UsuariosAba() {
  const { data: usuarios, isError, refetch } = useUsuarios();
  const { data: grupos = [] } = useGrupos();
  const { data: eu } = useSessao();
  const salvar = useSalvarUsuario();
  const avisos = useAvisosSituacao();
  const [busca, setBusca] = useState("");
  const [rapido, setRapido] = useState(false);
  // Grupos de permissões são uma tela à parte, com permissão própria.
  const pode = useAcesso();
  const navigate = useNavigate();

  const grupoDe = (id: string) => grupos.find((g) => g.id === id);
  const termo = normalizar(busca);
  const linhas = usuarios
    ?.filter((u) => normalizar(`${u.nome} ${u.email}`).includes(termo))
    .map((u) => ({ ...u, ativa: u.ativo }));

  const todos = usuarios ?? [];
  const resumo = [
    { icone: <Users />, rotulo: "Usuários", valor: todos.length },
    { icone: <UserCheck />, rotulo: "Ativos", valor: todos.filter((u) => u.ativo).length },
    {
      icone: <Smartphone />,
      rotulo: "Com 2FA",
      valor: todos.filter((u) => u.doisFatores).length,
    },
    { icone: <ShieldCheck />, rotulo: "Grupos", valor: grupos.length },
  ];

  return (
    <>
      {usuarios && (
        <div className={estilos.resumoUsuarios}>
          {resumo.map((r) => (
            <div key={r.rotulo}>
              <span aria-hidden>{r.icone}</span>
              <strong>{r.valor}</strong>
              <small>{r.rotulo}</small>
            </div>
          ))}
        </div>
      )}
      <TabelaCadastro<Linha>
        busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar usuário" }}
        acoes={
          <>
            {pode("grupos") && (
              <Button icon={<ShieldCheck aria-hidden />} onClick={() => navigate(LISTA_GRUPOS)}>
                Grupos de permissões
              </Button>
            )}
            {pode("usuarios", "criar") && (
              <Button icon={<Zap aria-hidden />} onClick={() => setRapido(true)}>
                Cadastro rápido
              </Button>
            )}
          </>
        }
        novo={{ rotulo: "Novo usuário", aoClicar: () => navigate(`${LISTA}/novo`) }}
        dados={linhas}
        erro={
          isError
            ? { titulo: "Não foi possível carregar os usuários", aoTentarDeNovo: refetch }
            : null
        }
        vazio="Nenhum usuário cadastrado."
        contagem={["usuário", "usuários"]}
        aoAbrir={(u) => navigate(`${LISTA}/${u.id}`)}
        colunas={[
          {
            title: "Usuário",
            key: "nome",
            render: (_, u) => (
              <span className={estilos.pessoa}>
                <AvatarUsuario usuario={u} />
                <NomeTabela
                  nome={u.id === eu?.id ? `${u.nome} (você)` : u.nome}
                  detalhe={u.apelido ? `${u.apelido} · ${u.email}` : u.email}
                />
              </span>
            ),
          },
          {
            title: "Grupo",
            key: "grupo",
            responsive: ["sm"],
            render: (_, u) => {
              const grupo = grupoDe(u.grupoId);
              return (
                <EtiquetaTabela
                  icone={grupo?.administrador ? <Lock aria-hidden /> : <ShieldCheck aria-hidden />}
                >
                  {grupo?.nome ?? ""}
                </EtiquetaTabela>
              );
            },
          },
          {
            title: "Verificação em 2 etapas",
            key: "doisFatores",
            responsive: ["md"],
            render: (_, u) =>
              u.doisFatores ? (
                <span className={estilos.doisFatores}>
                  <Smartphone aria-hidden /> Ativa
                </span>
              ) : (
                <span className={estilos.semDoisFatores}>Desligada</span>
              ),
          },
          ...colunasSituacao<Linha>({
            aoEditar: (u) => navigate(`${LISTA}/${u.id}`),
            aoAlternarAtiva: (u, ativo) =>
              salvar.mutate(
                {
                  id: u.id,
                  // Manda tudo: o que não vier (apelido, telefone...) seria apagado.
                  dados: {
                    nome: u.nome,
                    apelido: u.apelido,
                    telefone: u.telefone,
                    nascimento: u.nascimento,
                    endereco: u.endereco,
                    email: u.email,
                    senha: null,
                    grupoId: u.grupoId,
                    ativo,
                  },
                },
                avisos(ativo),
              ),
          }),
        ]}
      />
      {rapido && <CadastroRapido grupos={grupos} aoFechar={() => setRapido(false)} />}
    </>
  );
}

interface ValoresRapido {
  nome: string;
  email: string;
  grupoId?: string;
}

/**
 * Cadastro rápido: só nome, e-mail e grupo. A senha é gerada e aparece no fim, para copiar
 * e mandar para a pessoa (que troca depois no Perfil).
 */
function CadastroRapido(props: { grupos: Grupo[]; aoFechar: () => void }) {
  const { grupos, aoFechar } = props;
  const [form] = Form.useForm<ValoresRapido>();
  const { data: eu } = useSessao();
  const salvar = useSalvarUsuario();
  const { message } = App.useApp();
  const [criado, setCriado] = useState<{ nome: string; email: string; senha: string } | null>(null);

  function enviar(v: ValoresRapido) {
    const senha = gerarSenha();
    const dados = validarFormulario(form, usuarioSchema, { ...v, senha, ativo: true });
    if (!dados) return;
    salvar.mutate(
      { dados },
      {
        onSuccess: () => setCriado({ nome: dados.nome, email: dados.email, senha }),
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  const copiar = (texto: string) =>
    void navigator.clipboard.writeText(texto).then(() => message.success("Copiado."));

  return (
    <Modal
      open
      title={criado ? "Usuário cadastrado" : "Cadastro rápido"}
      onCancel={aoFechar}
      destroyOnHidden
      footer={
        criado ? (
          <Button type="primary" onClick={aoFechar}>
            Pronto
          </Button>
        ) : (
          <>
            <Button onClick={aoFechar}>Cancelar</Button>
            <Button type="primary" loading={salvar.isPending} onClick={form.submit}>
              Cadastrar
            </Button>
          </>
        )
      }
    >
      {criado ? (
        <div className={estilos.criado}>
          <p>
            Passe estes dados para <strong>{criado.nome}</strong>. A senha não aparece de novo: ela
            troca depois no Perfil.
          </p>
          <dl>
            <div>
              <dt>E-mail</dt>
              <dd>{criado.email}</dd>
            </div>
            <div>
              <dt>Senha</dt>
              <dd>
                <code>{criado.senha}</code>
              </dd>
            </div>
          </dl>
          <Button
            icon={<Copy aria-hidden />}
            onClick={() => copiar(`E-mail: ${criado.email}\nSenha: ${criado.senha}`)}
          >
            Copiar e-mail e senha
          </Button>
        </div>
      ) : (
        <Form<ValoresRapido>
          form={form}
          layout="vertical"
          requiredMark={false}
          className={estilos.formulario}
          onFinish={enviar}
        >
          <Form.Item label="Nome" name="nome">
            <Input autoFocus maxLength={100} />
          </Form.Item>
          <Form.Item label="E-mail (usado no login)" name="email">
            <Input type="email" autoComplete="off" />
          </Form.Item>
          <Form.Item label="Grupo de permissões" name="grupoId">
            <Select
              placeholder="Selecione"
              options={grupos.map((g) => ({
                value: g.id,
                label: g.administrador ? `${g.nome} (acesso total)` : g.nome,
                disabled: g.administrador && !eu?.administrador,
              }))}
            />
          </Form.Item>
          <p className={estilos.explicacao}>A senha é gerada na hora e aparece ao cadastrar.</p>
        </Form>
      )}
    </Modal>
  );
}
