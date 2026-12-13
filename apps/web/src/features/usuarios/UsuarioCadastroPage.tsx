import {
  TODAS_AS_PERMISSOES,
  type Usuario,
  usuarioEdicaoSchema,
  usuarioSchema,
} from "@prumo/shared";
import { App, Button, Form, Input, Select, Switch } from "antd";
import { Copy, KeyRound } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { formatarTelefone } from "../../lib/formatos.ts";
import { useCopiar } from "../../lib/copiar.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { gerarSenha } from "../../lib/senha.ts";
import { useSessao } from "../auth/api.ts";
import { CamposEndereco, enderecoInicial } from "../../components/CamposEndereco.tsx";
import estilosForm from "../lancamentos/formulario.module.css";
import { useExcluirUsuario, useGrupos, useSalvarUsuario, useUsuarios } from "./api.ts";
import { TelasLiberadas } from "./GruposPage.tsx";
import estilos from "./usuarios.module.css";

const LISTA = "/configuracoes/usuarios";

export function UsuarioCadastroPage() {
  const { id } = useParams();
  const { data: usuarios, isPending } = useUsuarios();
  const navigate = useNavigate();
  const novo = id === "novo";
  const usuario = usuarios?.find((u) => u.id === id) ?? null;
  const estado = novo || usuario ? "pronto" : isPending ? "carregando" : "nao-encontrado";
  const { data: eu } = useSessao();
  const excluir = useExcluirUsuario();
  const { message, modal } = App.useApp();

  function confirmarExclusao() {
    if (!usuario) return;
    modal.confirm({
      title: `Excluir ${usuario.nome}?`,
      content:
        "Perde o acesso na hora e some da lista; o que fez continua nos logs. Só dá para excluir quem ainda não lançou nada. Quem já usa o Prumo pode ser desativado.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(usuario.id).then(
          () => {
            message.success("Usuário excluído.");
            navigate(LISTA);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Usuários" }}
      titulo={novo ? "Novo usuário" : (usuario?.nome ?? "Usuário")}
      formulario="form-usuario"
      // Ninguém se exclui (nem perde o acesso sem querer).
      aoExcluir={usuario && usuario.id !== eu?.id ? confirmarExclusao : undefined}
      estado={estado}
    >
      <Formulario usuario={usuario} aoSalvar={() => navigate(LISTA)} />
    </PaginaCadastro>
  );
}

interface Valores {
  nome: string;
  apelido: string;
  email: string;
  telefone: string;
  nascimento: string;
  endereco: ReturnType<typeof enderecoInicial>;
  senha: string;
  grupoId?: string;
  ativo: boolean;
}

function Formulario({ usuario, aoSalvar }: { usuario: Usuario | null; aoSalvar: () => void }) {
  const [form] = Form.useForm<Valores>();
  const { data: grupos = [] } = useGrupos();
  const { data: eu } = useSessao();
  const salvar = useSalvarUsuario();
  const { message } = App.useApp();
  const copiar = useCopiar();
  const souEu = usuario?.id === eu?.id;
  // E-mail e senha de outra pessoa (o acesso dela): só o administrador troca.
  const acessoTravado = !!usuario && !souEu && !eu?.administrador;
  const senha = Form.useWatch("senha", form);
  const grupoId = Form.useWatch("grupoId", form);
  const grupo = grupos.find((g) => g.id === grupoId);

  function enviar(v: Valores) {
    const comuns = {
      ...v,
      apelido: v.apelido || null,
      telefone: v.telefone || null,
      nascimento: v.nascimento || null,
    };
    const aoConcluir = {
      onSuccess: () => {
        message.success(usuario ? "Usuário atualizado." : "Usuário cadastrado.");
        aoSalvar();
      },
      onError: (erro: Error) => message.error(erro.message),
    };
    if (usuario) {
      const dados = validarFormulario(form, usuarioEdicaoSchema, {
        ...comuns,
        senha: v.senha || null,
      });
      if (dados) salvar.mutate({ id: usuario.id, dados }, aoConcluir);
    } else {
      const dados = validarFormulario(form, usuarioSchema, comuns);
      if (dados) salvar.mutate({ dados }, aoConcluir);
    }
  }

  return (
    <Form<Valores>
      id="form-usuario"
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={enviar}
      initialValues={{
        nome: usuario?.nome ?? "",
        apelido: usuario?.apelido ?? "",
        email: usuario?.email ?? "",
        telefone: formatarTelefone(usuario?.telefone ?? null),
        nascimento: usuario?.nascimento ?? "",
        endereco: enderecoInicial(usuario?.endereco),
        senha: "",
        grupoId: usuario?.grupoId,
        ativo: usuario?.ativo ?? true,
      }}
    >
      <SecaoFormulario
        titulo="Quem é"
        descricao="Já fica no perfil da pessoa, que pode completar ou corrigir depois."
      >
        <div className={estilosForm.linha}>
          <Form.Item label="Nome" name="nome">
            <Input autoFocus={!usuario} maxLength={100} />
          </Form.Item>
          <Form.Item label="Apelido" name="apelido" extra="Opcional. Aparece na saudação.">
            <Input maxLength={40} placeholder="Ex.: Duda" />
          </Form.Item>
        </div>
        <div className={estilosForm.linha}>
          <Form.Item
            label="Telefone"
            name="telefone"
            normalize={(valor: string) => formatarTelefone(valor)}
          >
            <Input inputMode="tel" placeholder="(00) 00000-0000" />
          </Form.Item>
          <Form.Item label="Data de nascimento" name="nascimento">
            <Input type="date" />
          </Form.Item>
        </div>
      </SecaoFormulario>

      <SecaoFormulario titulo="Endereço" descricao="Opcional.">
        <CamposEndereco />
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Acesso"
        descricao="O e-mail e a senha são o que a pessoa usa para entrar."
      >
        <Form.Item label="E-mail" name="email">
          <Input type="email" autoComplete="off" disabled={acessoTravado} />
        </Form.Item>
        {acessoTravado ? (
          <p className={estilos.aviso}>
            Só um administrador troca o e-mail ou a senha de outra pessoa.
          </p>
        ) : (
          <Form.Item
            label={usuario ? "Nova senha" : "Senha inicial"}
            // O campo fica dentro de um grupo (com os botões): o rótulo aponta para ele.
            htmlFor="senha"
            extra={
              usuario
                ? "Deixe em branco para manter. Preenchida, a pessoa sai de todos os aparelhos."
                : "Passe para a pessoa: ela troca depois no Perfil."
            }
          >
            <div className={estilos.senhaGerada}>
              <Form.Item name="senha" noStyle>
                <Input.Password autoComplete="new-password" />
              </Form.Item>
              <Button
                icon={<KeyRound aria-hidden />}
                onClick={() => form.setFieldValue("senha", gerarSenha())}
              >
                Gerar senha
              </Button>
              {senha && (
                <Button
                  aria-label="Copiar a senha"
                  icon={<Copy aria-hidden />}
                  onClick={() => copiar(senha, "Senha copiada.")}
                />
              )}
            </div>
          </Form.Item>
        )}
        <div className={estilosForm.linha}>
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
        </div>
        {grupo && (
          <div className={estilos.previa}>
            <span>O que o grupo {grupo.nome} libera</span>
            <TelasLiberadas
              permissoes={grupo.administrador ? TODAS_AS_PERMISSOES : grupo.permissoes}
            />
          </div>
        )}
      </SecaoFormulario>
    </Form>
  );
}
