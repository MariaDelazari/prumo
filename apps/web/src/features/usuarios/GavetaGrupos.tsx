import {
  AREAS,
  type Area,
  type Grupo,
  grupoSchema,
  NOMES_AREA,
  type Nivel,
  type Permissoes,
} from "@prumo/shared";
import { PlusOutlined } from "@ant-design/icons";
import { App, Button, Drawer, Empty, Form, Input, Segmented, Skeleton } from "antd";
import { ArrowLeft, Lock, Trash2 } from "lucide-react";
import { useState } from "react";
import { validarFormulario } from "../../lib/formulario.ts";
import { useExcluirGrupo, useGrupos, useSalvarGrupo } from "./api.ts";
import estilos from "./usuarios.module.css";

type Escolha = Nivel | "nenhum";

const OPCOES: { value: Escolha; label: string }[] = [
  { value: "nenhum", label: "Sem acesso" },
  { value: "ver", label: "Ver" },
  { value: "editar", label: "Editar" },
];

const resumo = (permissoes: Permissoes) => {
  const areas = AREAS.filter((a) => permissoes[a]).map((a) => NOMES_AREA[a].nome);
  return areas.length ? areas.join(", ") : "Nenhuma área liberada";
};

/** Os grupos de permissões: cada um diz o que quem está nele vê e altera. */
export function GavetaGrupos({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const { data: grupos } = useGrupos();
  // null: a lista; "novo": cadastro; um grupo: edição.
  const [editando, setEditando] = useState<Grupo | "novo" | null>(null);

  return (
    <Drawer
      open={aberta}
      onClose={() => {
        setEditando(null);
        aoFechar();
      }}
      title="Grupos de permissões"
      size={560}
      destroyOnHidden
    >
      {editando ? (
        <FormularioGrupo
          key={editando === "novo" ? "novo" : editando.id}
          grupo={editando === "novo" ? null : editando}
          aoVoltar={() => setEditando(null)}
        />
      ) : !grupos ? (
        <Skeleton active />
      ) : (
        <>
          <p className={estilos.explicacao}>
            Cada usuário só vê os próprios dados. O grupo diz quais telas ele abre e se pode alterar
            ou só consultar.
          </p>
          <ul className={estilos.grupos}>
            {grupos.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  className={estilos.grupo}
                  disabled={g.administrador}
                  onClick={() => setEditando(g)}
                >
                  <span className={estilos.grupoTopo}>
                    <strong>{g.nome}</strong>
                    <small>
                      {g.usuarios === 1 ? "1 usuário" : `${g.usuarios || "Nenhum"} usuários`}
                    </small>
                  </span>
                  <span className={estilos.grupoAreas}>
                    {g.administrador ? (
                      <>
                        <Lock aria-hidden /> Acesso total, inclusive usuários e permissões
                      </>
                    ) : (
                      resumo(g.permissoes)
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {grupos.length === 1 && (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Crie um grupo para dar acesso a outras pessoas."
            />
          )}
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditando("novo")}>
            Novo grupo
          </Button>
        </>
      )}
    </Drawer>
  );
}

type Valores = { nome: string } & Record<Area, Escolha>;

function FormularioGrupo({ grupo, aoVoltar }: { grupo: Grupo | null; aoVoltar: () => void }) {
  const [form] = Form.useForm<Valores>();
  const salvar = useSalvarGrupo();
  const excluir = useExcluirGrupo();
  const { message, modal } = App.useApp();

  const iniciais = {
    nome: grupo?.nome ?? "",
    ...Object.fromEntries(AREAS.map((a) => [a, grupo?.permissoes[a] ?? "nenhum"])),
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
          message.success(grupo ? "Grupo atualizado." : "Grupo criado.");
          aoVoltar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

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
            aoVoltar();
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <Form<Valores>
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={iniciais}
      onFinish={enviar}
    >
      <Button type="link" className={estilos.voltar} icon={<ArrowLeft />} onClick={aoVoltar}>
        Grupos
      </Button>
      <Form.Item label="Nome do grupo" name="nome">
        <Input autoFocus maxLength={60} placeholder="Ex.: Família" />
      </Form.Item>
      <div className={estilos.areas}>
        {AREAS.map((area) => (
          <div key={area} className={estilos.area}>
            <div>
              <strong>{NOMES_AREA[area].nome}</strong>
              <small>{NOMES_AREA[area].descricao}</small>
            </div>
            <Form.Item name={area} noStyle>
              <Segmented options={OPCOES} size="small" />
            </Form.Item>
          </div>
        ))}
      </div>
      <footer className={estilos.rodapeGrupo}>
        {grupo && (
          <Button danger icon={<Trash2 />} onClick={confirmarExclusao}>
            Excluir
          </Button>
        )}
        <Button type="primary" htmlType="submit" loading={salvar.isPending}>
          Salvar
        </Button>
      </footer>
    </Form>
  );
}
