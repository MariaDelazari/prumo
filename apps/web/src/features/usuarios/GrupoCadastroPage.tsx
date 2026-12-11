import { type Grupo, grupoSchema, type Permissoes, TODAS_AS_PERMISSOES } from "@prumo/shared";
import { Alert, App, Form, Input } from "antd";
import { useNavigate, useParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useExcluirGrupo, useGrupos, useSalvarGrupo, useUsuarios } from "./api.ts";
import { CampoPermissoes } from "./CampoPermissoes.tsx";
import { LISTA_GRUPOS } from "./GruposPage.tsx";
import estilos from "./usuarios.module.css";

type Valores = { nome: string; permissoes: Permissoes };

export function GrupoCadastroPage() {
  const { id } = useParams();
  const { data: grupos, isPending } = useGrupos();
  const excluir = useExcluirGrupo();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const novo = id === "novo";
  const grupo = grupos?.find((g) => g.id === id) ?? null;
  const estado = novo || grupo ? "pronto" : isPending ? "carregando" : "nao-encontrado";

  function confirmarExclusao() {
    if (!grupo) return;
    modal.confirm({
      title: `Excluir o grupo ${grupo.nome}?`,
      content: "Só dá para excluir um grupo sem usuários.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(grupo.id).then(
          () => {
            message.success("Grupo excluído.");
            navigate(LISTA_GRUPOS);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={{ para: LISTA_GRUPOS, rotulo: "Grupos de permissões" }}
      titulo={novo ? "Novo grupo" : (grupo?.nome ?? "Grupo")}
      formulario="form-grupo"
      aoExcluir={grupo && !grupo.administrador ? confirmarExclusao : undefined}
      estado={estado}
      somenteLeitura={grupo?.administrador}
    >
      <FormularioGrupo grupo={grupo} aoSalvar={() => navigate(LISTA_GRUPOS)} />
    </PaginaCadastro>
  );
}

function FormularioGrupo({ grupo, aoSalvar }: { grupo: Grupo | null; aoSalvar: () => void }) {
  const [form] = Form.useForm<Valores>();
  const salvar = useSalvarGrupo();
  const { data: usuarios = [] } = useUsuarios();
  const { message } = App.useApp();
  const fixo = !!grupo?.administrador;
  const membros = grupo ? usuarios.filter((u) => u.grupoId === grupo.id) : [];

  const iniciais: Valores = {
    nome: grupo?.nome ?? "",
    permissoes: fixo ? TODAS_AS_PERMISSOES : (grupo?.permissoes ?? {}),
  };

  function enviar({ nome, permissoes }: Valores) {
    const dados = validarFormulario(form, grupoSchema, { nome, permissoes });
    if (!dados) return;
    salvar.mutate(
      { id: grupo?.id, dados },
      {
        onSuccess: () => {
          message.success(
            grupo ? "Grupo atualizado. Vale na hora para quem está nele." : "Grupo criado.",
          );
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form<Valores>
      id="form-grupo"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={iniciais}
      onFinish={enviar}
      disabled={fixo}
    >
      {fixo && (
        <Alert
          type="info"
          showIcon
          className={estilos.aviso}
          message="O grupo Administrador tem acesso a tudo e não pode ser alterado."
          description="Assim sempre há alguém que gerencia os usuários. Para limitar alguém, crie outro grupo."
        />
      )}

      <SecaoFormulario titulo="Grupo">
        <Form.Item label="Nome" name="nome" className={estilos.nomeGrupo}>
          <Input autoFocus={!grupo} maxLength={60} placeholder="Ex.: Família" />
        </Form.Item>
      </SecaoFormulario>

      <SecaoFormulario
        titulo="O que o grupo libera"
        descricao="Marque o que quem está no grupo pode fazer. O que não estiver marcado nem aparece no menu."
      >
        <Form.Item name="permissoes" noStyle>
          <CampoPermissoes disabled={fixo} />
        </Form.Item>
      </SecaoFormulario>

      {grupo && (
        <SecaoFormulario
          titulo="Quem está neste grupo"
          descricao="Para trocar alguém de grupo, edite o usuário em Configurações › Usuários."
        >
          {membros.length ? (
            <ul className={estilos.membros}>
              {membros.map((u) => (
                <li key={u.id}>
                  <strong>{u.nome}</strong>
                  <small>{u.email}</small>
                  {!u.ativo && <small>inativo</small>}
                </li>
              ))}
            </ul>
          ) : (
            <p className={estilos.explicacao}>Ninguém ainda.</p>
          )}
        </SecaoFormulario>
      )}
    </Form>
  );
}
