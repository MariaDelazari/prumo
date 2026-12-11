import {
  type Meta,
  type MetaInput,
  metaSchema,
  type MovimentoMetaInput,
  movimentoMetaSchema,
  type TipoMovimentoMeta,
} from "@prumo/shared";
import { PlusOutlined } from "@ant-design/icons";
import { App, Button, Empty, Form, Input, Modal, Skeleton, Switch } from "antd";
import { Target, Trash2 } from "lucide-react";
import { useState } from "react";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { diasEntre, formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import estilosForm from "../lancamentos/formulario.module.css";
import {
  useExcluirMeta,
  useExcluirMovimentoMeta,
  useMetas,
  useMovimentarMeta,
  useSalvarMeta,
} from "./api.ts";
import estilos from "./MetasPage.module.css";

/** "Guarde R$ 500,00 por mês até jul/2027", contando os meses que faltam até o prazo. */
function porMes(meta: Meta): string | null {
  const falta = meta.valorAlvo - meta.guardado;
  if (!meta.prazo || falta <= 0) return null;
  const meses = Math.max(1, Math.ceil(diasEntre(hoje(), meta.prazo) / 30));
  if (meta.prazo < hoje()) return "O prazo já passou.";
  return `Guarde ${formatarReais(Math.ceil(falta / meses))} por mês até ${formatarData(meta.prazo)}.`;
}

export function MetasPage() {
  const { data: metas, isPending } = useMetas();
  const excluirMovimento = useExcluirMovimentoMeta();
  const { message } = App.useApp();
  const [editando, setEditando] = useState<Meta | "nova" | null>(null);
  const [movimentando, setMovimentando] = useState<{ meta: Meta; tipo: TipoMovimentoMeta } | null>(
    null,
  );

  return (
    <>
      <CabecalhoPagina
        icone={<Target />}
        titulo="Metas"
        descricao="Reservas para o que você quer conquistar. O dinheiro continua nas contas."
        acoes={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditando("nova")}>
            Nova meta
          </Button>
        }
      />

      {isPending ? (
        <Skeleton active />
      ) : !metas?.length ? (
        <Empty description="Nenhuma meta ainda. Que tal uma reserva de emergência?" />
      ) : (
        <div className={estilos.grade}>
          {metas.map((meta) => {
            const parte = Math.min(100, (meta.guardado / meta.valorAlvo) * 100);
            const dica = porMes(meta);
            return (
              <section
                key={meta.id}
                className={`${estilos.cartao} ${meta.ativa ? "" : estilos.inativa}`}
              >
                <header className={estilos.topo}>
                  <h2>{meta.nome}</h2>
                  <Button size="small" type="text" onClick={() => setEditando(meta)}>
                    Editar
                  </Button>
                </header>
                <div className={estilos.valores}>
                  <strong>{formatarReais(meta.guardado)}</strong>
                  <span>de {formatarReais(meta.valorAlvo)}</span>
                </div>
                <div className={estilos.trilho}>
                  <span style={{ width: `${parte}%` }} />
                </div>
                <p className={estilos.dica}>
                  {meta.guardado >= meta.valorAlvo
                    ? "Meta alcançada!"
                    : `${parte.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% · ${dica ?? `Faltam ${formatarReais(meta.valorAlvo - meta.guardado)}.`}`}
                </p>
                <div className={estilos.botoes}>
                  <Button type="primary" onClick={() => setMovimentando({ meta, tipo: "aporte" })}>
                    Guardar
                  </Button>
                  <Button
                    disabled={meta.guardado <= 0}
                    onClick={() => setMovimentando({ meta, tipo: "retirada" })}
                  >
                    Retirar
                  </Button>
                </div>
                {meta.movimentos.length > 0 && (
                  <ul className={estilos.movimentos}>
                    {meta.movimentos.slice(0, 4).map((m) => (
                      <li key={m.id}>
                        <span>
                          {formatarData(m.data)} ·{" "}
                          {m.observacao ?? (m.tipo === "aporte" ? "Guardado" : "Retirado")}
                        </span>
                        <strong className={m.tipo === "aporte" ? estilos.entrada : estilos.saida}>
                          {m.tipo === "aporte" ? "+ " : "− "}
                          {formatarReais(m.valor)}
                        </strong>
                        <Button
                          size="small"
                          type="text"
                          aria-label="Apagar movimento"
                          icon={<Trash2 className={estilos.icone} />}
                          onClick={() =>
                            excluirMovimento.mutate(m.id, {
                              onError: (erro) => message.error(erro.message),
                            })
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <JanelaMeta meta={editando} aoFechar={() => setEditando(null)} />
      <JanelaMovimento alvo={movimentando} aoFechar={() => setMovimentando(null)} />
    </>
  );
}

function JanelaMeta({ meta, aoFechar }: { meta: Meta | "nova" | null; aoFechar: () => void }) {
  const [form] = Form.useForm<MetaInput>();
  const salvar = useSalvarMeta();
  const excluir = useExcluirMeta();
  const { message, modal } = App.useApp();
  const existente = meta && meta !== "nova" ? meta : null;

  function enviar(valores: MetaInput) {
    const dados = validarFormulario(form, metaSchema, {
      ...valores,
      prazo: valores.prazo || null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id: existente?.id, dados },
      {
        onSuccess: () => {
          message.success(existente ? "Meta atualizada." : "Meta criada.");
          aoFechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Modal
      open={!!meta}
      destroyOnHidden
      title={existente ? "Editar meta" : "Nova meta"}
      onCancel={aoFechar}
      footer={[
        existente && (
          <Button
            key="excluir"
            danger
            className={estilos.excluir}
            onClick={() =>
              modal.confirm({
                title: `Excluir ${existente.nome}?`,
                content:
                  "Os registros de guardado e retirado dela também somem. As contas não mudam.",
                okText: "Excluir",
                okButtonProps: { danger: true },
                cancelText: "Cancelar",
                onOk: () => excluir.mutateAsync(existente.id).then(aoFechar),
              })
            }
          >
            Excluir
          </Button>
        ),
        <Button key="cancelar" onClick={aoFechar}>
          Cancelar
        </Button>,
        <Button
          key="salvar"
          type="primary"
          htmlType="submit"
          form="form-meta"
          loading={salvar.isPending}
        >
          Salvar
        </Button>,
      ]}
    >
      <Form
        id="form-meta"
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={existente ?? { nome: "", valorAlvo: null, prazo: null, ativa: true }}
        onFinish={enviar}
        style={{ marginTop: 16 }}
      >
        <Form.Item label="Nome" name="nome">
          <Input maxLength={80} placeholder="Ex.: Reserva de emergência" />
        </Form.Item>
        <div className={estilosForm.linha}>
          <Form.Item label="Quanto quer juntar" name="valorAlvo">
            <CampoDinheiro />
          </Form.Item>
          <Form.Item label="Até quando" name="prazo" extra="Opcional.">
            <Input type="date" />
          </Form.Item>
        </div>
        {existente && (
          <Form.Item name="ativa" valuePropName="checked" label="Meta ativa">
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

function JanelaMovimento(props: {
  alvo: { meta: Meta; tipo: TipoMovimentoMeta } | null;
  aoFechar: () => void;
}) {
  const { alvo, aoFechar } = props;
  const [form] = Form.useForm<MovimentoMetaInput>();
  const movimentar = useMovimentarMeta();
  const { message } = App.useApp();
  const aporte = alvo?.tipo === "aporte";

  function enviar(valores: MovimentoMetaInput) {
    if (!alvo) return;
    const dados = validarFormulario(form, movimentoMetaSchema, {
      ...valores,
      tipo: alvo.tipo,
      observacao: valores.observacao ?? null,
    });
    if (!dados) return;
    movimentar.mutate(
      { id: alvo.meta.id, dados },
      {
        onSuccess: () => {
          message.success(aporte ? "Valor guardado na meta." : "Valor retirado da meta.");
          aoFechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Modal
      open={!!alvo}
      destroyOnHidden
      title={alvo && `${aporte ? "Guardar em" : "Retirar de"} ${alvo.meta.nome}`}
      onCancel={aoFechar}
      okText={aporte ? "Guardar" : "Retirar"}
      cancelText="Cancelar"
      okButtonProps={{
        htmlType: "submit",
        form: "form-movimento-meta",
        loading: movimentar.isPending,
      }}
    >
      <Form
        id="form-movimento-meta"
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ valor: null, data: hoje(), observacao: null }}
        onFinish={enviar}
        style={{ marginTop: 16 }}
      >
        <div className={estilosForm.linha}>
          <Form.Item label="Valor" name="valor">
            <CampoDinheiro />
          </Form.Item>
          <Form.Item label="Data" name="data">
            <Input type="date" />
          </Form.Item>
        </div>
        <Form.Item label="Observação" name="observacao">
          <Input maxLength={200} placeholder="Opcional" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
