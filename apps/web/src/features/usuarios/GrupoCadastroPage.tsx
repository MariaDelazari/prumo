import { AREAS, type Area, type Grupo, grupoSchema, NOMES_AREA, type Nivel } from "@prumo/shared";
import { Alert, App, Button, Form, Input, Segmented } from "antd";
import { useNavigate, useParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useExcluirGrupo, useGrupos, useSalvarGrupo, useUsuarios } from "./api.ts";
import { LISTA_GRUPOS } from "./GruposPage.tsx";
import estilos from "./usuarios.module.css";

type Escolha = Nivel | "nenhum";
type Valores = { nome: string } & Record<Area, Escolha>;

const OPCOES: { value: Escolha; label: string }[] = [
  { value: "nenhum", label: "Sem acesso" },
  { value: "ver", label: "Ver" },
  { value: "editar", label: "Editar" },
];

/**
 * Atalhos para marcar tudo de uma vez. Usuários e permissões fica de fora de propósito:
 * dar a alguém o poder de mexer nos acessos é sempre uma escolha à parte.
 */
const ATALHOS: { rotulo: string; nivel: Escolha }[] = [
  { rotulo: "Só consultar", nivel: "ver" },
  { rotulo: "Usar tudo", nivel: "editar" },
  { rotulo: "Limpar", nivel: "nenhum" },
];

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

  const iniciais = {
    nome: grupo?.nome ?? "",
    ...Object.fromEntries(
      AREAS.map((a) => [a, fixo ? "editar" : (grupo?.permissoes[a] ?? "nenhum")]),
    ),
  } as Valores;

  function enviar({ nome, ...areas }: Valores) {
    const permissoes = Object.fromEntries(
      AREAS.filter((a) => areas[a] !== "nenhum").map((a) => [a, areas[a]]),
    );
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
        descricao="Ver só consulta. Editar também cadastra, altera e exclui. Sem acesso, a tela nem aparece no menu."
      >
        {!fixo && (
          <div className={estilos.atalhos}>
            {ATALHOS.map(({ rotulo, nivel }) => (
              <Button
                key={rotulo}
                size="small"
                onClick={() =>
                  form.setFieldsValue(
                    Object.fromEntries(
                      AREAS.filter((a) => a !== "usuarios").map((a) => [a, nivel]),
                    ),
                  )
                }
              >
                {rotulo}
              </Button>
            ))}
          </div>
        )}
        <div className={estilos.areas}>
          {AREAS.map((area) => (
            <div key={area} className={estilos.area}>
              <div>
                <strong>{NOMES_AREA[area].nome}</strong>
                <small>{NOMES_AREA[area].descricao}</small>
              </div>
              <Form.Item name={area} noStyle>
                <Segmented options={OPCOES} />
              </Form.Item>
            </div>
          ))}
        </div>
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
