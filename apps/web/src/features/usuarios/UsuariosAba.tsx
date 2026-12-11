import { type Grupo, type Usuario, usuarioEdicaoSchema, usuarioSchema } from "@prumo/shared";
import { App, Button, Form, Input, Modal, Select, Switch } from "antd";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  colunasSituacao,
  EtiquetaTabela,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useSessao } from "../auth/api.ts";
import { GavetaGrupos } from "./GavetaGrupos.tsx";
import { useGrupos, useSalvarUsuario, useUsuarios } from "./api.ts";
import estilos from "./usuarios.module.css";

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
  // null: fechada; "novo": cadastro; um usuário: edição.
  const [janela, setJanela] = useState<Usuario | "novo" | null>(null);
  const [gruposAbertos, setGruposAbertos] = useState(false);

  const nomeDoGrupo = (id: string) => grupos.find((g) => g.id === id)?.nome ?? "";
  const termo = normalizar(busca);
  const linhas = usuarios
    ?.filter((u) => normalizar(`${u.nome} ${u.email}`).includes(termo))
    .map((u) => ({ ...u, ativa: u.ativo }));

  return (
    <>
      <TabelaCadastro<Linha>
        busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar usuário" }}
        acoes={
          <Button icon={<ShieldCheck aria-hidden />} onClick={() => setGruposAbertos(true)}>
            Grupos de permissões
          </Button>
        }
        novo={{ rotulo: "Novo usuário", aoClicar: () => setJanela("novo") }}
        dados={linhas}
        erro={
          isError
            ? { titulo: "Não foi possível carregar os usuários", aoTentarDeNovo: refetch }
            : null
        }
        vazio="Nenhum usuário cadastrado."
        contagem={["usuário", "usuários"]}
        aoAbrir={setJanela}
        colunas={[
          {
            title: "Usuário",
            key: "nome",
            render: (_, u) => (
              <NomeTabela nome={u.id === eu?.id ? `${u.nome} (você)` : u.nome} detalhe={u.email} />
            ),
          },
          {
            title: "Grupo",
            key: "grupo",
            responsive: ["sm"],
            render: (_, u) => <EtiquetaTabela>{nomeDoGrupo(u.grupoId)}</EtiquetaTabela>,
          },
          {
            title: "2FA",
            key: "doisFatores",
            responsive: ["md"],
            render: (_, u) => (u.doisFatores ? "Ativo" : "—"),
          },
          ...colunasSituacao<Linha>({
            aoEditar: setJanela,
            aoAlternarAtiva: (u, ativo) =>
              salvar.mutate(
                {
                  id: u.id,
                  dados: { nome: u.nome, email: u.email, senha: null, grupoId: u.grupoId, ativo },
                },
                avisos(ativo),
              ),
          }),
        ]}
      />
      {janela && (
        <JanelaUsuario
          usuario={janela === "novo" ? null : janela}
          grupos={grupos}
          aoFechar={() => setJanela(null)}
        />
      )}
      <GavetaGrupos aberta={gruposAbertos} aoFechar={() => setGruposAbertos(false)} />
    </>
  );
}

interface Valores {
  nome: string;
  email: string;
  senha: string;
  grupoId: string;
  ativo: boolean;
}

function JanelaUsuario(props: { usuario: Usuario | null; grupos: Grupo[]; aoFechar: () => void }) {
  const { usuario, grupos, aoFechar } = props;
  const [form] = Form.useForm<Valores>();
  const { data: eu } = useSessao();
  const salvar = useSalvarUsuario();
  const { message } = App.useApp();
  const souEu = usuario?.id === eu?.id;

  function enviar(valores: Valores) {
    const aoConcluir = {
      onSuccess: () => {
        message.success(usuario ? "Usuário atualizado." : "Usuário cadastrado.");
        aoFechar();
      },
      onError: (erro: Error) => message.error(erro.message),
    };
    if (usuario) {
      const dados = validarFormulario(form, usuarioEdicaoSchema, {
        ...valores,
        senha: valores.senha || null,
      });
      if (dados) salvar.mutate({ id: usuario.id, dados }, aoConcluir);
    } else {
      const dados = validarFormulario(form, usuarioSchema, valores);
      if (dados) salvar.mutate({ dados }, aoConcluir);
    }
  }

  return (
    <Modal
      open
      title={usuario ? "Editar usuário" : "Novo usuário"}
      okText="Salvar"
      cancelText="Cancelar"
      onOk={form.submit}
      onCancel={aoFechar}
      confirmLoading={salvar.isPending}
      destroyOnHidden
    >
      <Form<Valores>
        form={form}
        layout="vertical"
        requiredMark={false}
        className={estilos.formulario}
        initialValues={{
          nome: usuario?.nome ?? "",
          email: usuario?.email ?? "",
          senha: "",
          grupoId: usuario?.grupoId,
          ativo: usuario?.ativo ?? true,
        }}
        onFinish={enviar}
      >
        <Form.Item label="Nome" name="nome">
          <Input autoFocus maxLength={100} />
        </Form.Item>
        <Form.Item label="E-mail (usado no login)" name="email">
          <Input type="email" autoComplete="off" />
        </Form.Item>
        <Form.Item
          label={usuario ? "Nova senha" : "Senha inicial"}
          name="senha"
          extra={
            usuario
              ? "Deixe em branco para manter. Preenchida, a pessoa sai de todos os aparelhos."
              : "A pessoa pode trocar depois em Configurações › Segurança."
          }
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          label="Grupo de permissões"
          name="grupoId"
          extra={souEu ? "Você não pode trocar o seu próprio grupo." : undefined}
        >
          <Select
            disabled={souEu}
            placeholder="Selecione"
            options={grupos.map((g) => ({
              value: g.id,
              label: g.administrador ? `${g.nome} (acesso total)` : g.nome,
              // Só um administrador dá acesso total.
              disabled: g.administrador && !eu?.administrador,
            }))}
          />
        </Form.Item>
        <Form.Item label="Ativo" name="ativo" valuePropName="checked">
          <Switch disabled={souEu} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
