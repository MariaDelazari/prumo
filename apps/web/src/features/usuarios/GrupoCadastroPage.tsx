import { type Grupo, grupoSchema, type Permissoes, TODAS_AS_PERMISSOES } from "@prumo/shared";
import { Alert, App, Form, Input, Select } from "antd";
import { ChevronRight, Lock, ShieldCheck } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { AvatarUsuario } from "../../components/AvatarUsuario.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useExcluirGrupo, useGrupos, useSalvarGrupo, useUsuarios } from "./api.ts";
import { CampoPermissoes } from "./CampoPermissoes.tsx";
import { LISTA_GRUPOS } from "./GruposPage.tsx";
import estilos from "./usuarios.module.css";

type Valores = { nome: string; permissoes: Permissoes };

const quantos = (n: number) => (n === 1 ? "1 usuário" : `${n || "Nenhum"} usuários`);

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
    // Com gente no grupo, escolhe-se para onde ela vai (o primeiro outro grupo já vem marcado).
    const outros = (grupos ?? []).filter((g) => g.id !== grupo.id);
    let destino = outros.find((g) => !g.administrador)?.id ?? outros[0]?.id;
    const um = grupo.usuarios === 1;
    modal.confirm({
      title: `Excluir o grupo ${grupo.nome}?`,
      content: grupo.usuarios ? (
        <div className={estilos.moverPara}>
          <p>
            {quantos(grupo.usuarios)} {um ? "está" : "estão"} neste grupo. Para qual grupo{" "}
            {um ? "ele vai" : "eles vão"}?
          </p>
          <Select
            defaultValue={destino}
            onChange={(v: string) => (destino = v)}
            options={outros.map((g) => ({ value: g.id, label: g.nome }))}
            aria-label="Grupo de destino"
          />
        </div>
      ) : (
        "Ninguém está nele. Não dá para desfazer."
      ),
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync({ id: grupo.id, moverPara: grupo.usuarios ? destino : undefined }).then(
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
      <FormularioGrupo
        grupo={grupo}
        modelos={(grupos ?? []).filter((g) => g.id !== grupo?.id && !g.administrador)}
        aoSalvar={() => navigate(LISTA_GRUPOS)}
      />
    </PaginaCadastro>
  );
}

function FormularioGrupo(props: { grupo: Grupo | null; modelos: Grupo[]; aoSalvar: () => void }) {
  const { grupo, modelos, aoSalvar } = props;
  const [form] = Form.useForm<Valores>();
  const salvar = useSalvarGrupo();
  const { data: usuarios = [] } = useUsuarios();
  const { message } = App.useApp();
  const fixo = !!grupo?.administrador;
  const membros = grupo ? usuarios.filter((u) => u.grupoId === grupo.id) : [];

  const iniciais: Valores = {
    nome: grupo?.nome ?? "",
    permissoes: fixo ? TODAS_AS_PERMISSOES : (grupo?.permissoes ?? []),
  };
  const marcadas = Form.useWatch("permissoes", form) ?? iniciais.permissoes;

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
      {/* O grupo num relance: quanto ele libera e quem está nele. */}
      <div className={estilos.resumoGrupo}>
        <span className={fixo ? estilos.iconeAdmin : estilos.iconeGrupo}>
          {fixo ? <Lock aria-hidden /> : <ShieldCheck aria-hidden />}
        </span>
        <div>
          <strong>
            {fixo
              ? "Acesso total"
              : `${marcadas.length} de ${TODAS_AS_PERMISSOES.length} ações liberadas`}
          </strong>
          <small>{grupo ? quantos(membros.length) : "Grupo novo, ninguém nele ainda"}</small>
        </div>
        {membros.length > 0 && (
          <span className={estilos.rostos}>
            {membros.slice(0, 5).map((u) => (
              <AvatarUsuario key={u.id} usuario={u} tamanho={30} />
            ))}
            {membros.length > 5 && <small>+{membros.length - 5}</small>}
          </span>
        )}
      </div>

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
          <CampoPermissoes disabled={fixo} modelos={modelos} />
        </Form.Item>
      </SecaoFormulario>

      {grupo && (
        <SecaoFormulario
          titulo="Quem está neste grupo"
          descricao="Para trocar alguém de grupo, abra o usuário."
        >
          {membros.length ? (
            <ul className={estilos.membros}>
              {membros.map((u) => (
                <li key={u.id}>
                  <Link to={`/configuracoes/usuarios/${u.id}`}>
                    <AvatarUsuario usuario={u} tamanho={36} />
                    <span className={estilos.membroNome}>
                      <strong>{u.nome}</strong>
                      <small>{u.email}</small>
                    </span>
                    {!u.ativo && <em>Inativo</em>}
                    <ChevronRight aria-hidden className={estilos.seta} />
                  </Link>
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
