import {
  MARCOS_META,
  type Meta,
  type MetaInput,
  metaSchema,
  type MovimentoMetaInput,
  movimentoMetaSchema,
  type ProgressoMeta,
  progressoMeta,
  type TipoMovimentoMeta,
} from "@prumo/shared";
import { PlusOutlined } from "@ant-design/icons";
import { App, Button, Drawer, Empty, Form, Input, Modal, Select, Skeleton, Switch } from "antd";
import { ChevronRight, Flame, PiggyBank, Target, Trash2, Trophy, Users } from "lucide-react";
import { useState } from "react";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { formatarData, formatarReais, hoje, nomeMes } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useSessao } from "../auth/api.ts";
import { usePodeEditarAqui } from "../auth/permissoes.ts";
import estilosForm from "../lancamentos/formulario.module.css";
import {
  useCompartilharMeta,
  useExcluirMeta,
  useExcluirMovimentoMeta,
  useMetas,
  useMovimentarMeta,
  useSalvarMeta,
  useUsuariosParaCompartilhar,
} from "./api.ts";
import estilos from "./MetasPage.module.css";

const mesPorExtenso = (mes: string) => nomeMes(mes).toLowerCase();
const meses = (n: number) => (n === 1 ? "1 mês" : `${n} meses`);

/** A frase que puxa para a próxima etapa: o que falta, o ritmo e quando chega lá. */
function dica(meta: Meta, p: ProgressoMeta): string {
  if (p.falta === 0) return "Meta alcançada! Parabéns pela constância.";
  if (meta.prazo && meta.prazo < hoje()) {
    return `O prazo passou. Faltam ${formatarReais(p.falta)}: dá para ajustar a data.`;
  }
  if (meta.prazo && p.necessarioPorMes) {
    const ate = mesPorExtenso(meta.prazo.slice(0, 7));
    const ritmo = p.ritmo >= p.necessarioPorMes ? " Você está no ritmo." : "";
    return `Guarde ${formatarReais(p.necessarioPorMes)} por mês até ${ate}.${ritmo}`;
  }
  if (p.previsao) return `No seu ritmo, chega lá em ${mesPorExtenso(p.previsao)}.`;
  return `Faltam ${formatarReais(p.falta)}. Que tal guardar um pouco este mês?`;
}

/** Para o "Guardar": o que falta do mês para seguir no plano (com prazo). */
function sugestao(p: ProgressoMeta): number | null {
  const falta = (p.necessarioPorMes ?? 0) - p.guardadoNoMes;
  return falta > 0 ? Math.min(falta, p.falta) : null;
}

export function MetasPage() {
  const { data: metas, isPending } = useMetas();
  const editavel = usePodeEditarAqui();
  const [editando, setEditando] = useState<Meta | "nova" | null>(null);
  const [movimentando, setMovimentando] = useState<{ meta: Meta; tipo: TipoMovimentoMeta } | null>(
    null,
  );
  const [abertaId, setAbertaId] = useState<string | null>(null);
  // Guarda só o id: depois de guardar ou retirar, a caixinha aberta mostra os dados novos.
  const aberta = metas?.find((m) => m.id === abertaId) ?? null;
  const dia = hoje();

  return (
    <>
      <CabecalhoPagina
        icone={<Target />}
        titulo="Metas"
        descricao="Caixinhas para o que você quer conquistar. O dinheiro continua nas contas."
        acoes={
          editavel && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditando("nova")}>
              Nova meta
            </Button>
          )
        }
      />

      {isPending ? (
        <Skeleton active />
      ) : !metas?.length ? (
        <Empty description="Nenhuma meta ainda. Que tal começar por uma reserva de emergência?" />
      ) : (
        <>
          <Resumo metas={metas} dia={dia} />
          <div className={estilos.grade}>
            {metas.map((meta) => {
              const p = progressoMeta(meta, dia);
              return (
                <button
                  key={meta.id}
                  type="button"
                  className={`${estilos.cartao} ${meta.ativa ? "" : estilos.inativa}`}
                  onClick={() => setAbertaId(meta.id)}
                >
                  <header className={estilos.topo}>
                    <h2>{meta.nome}</h2>
                    <ChevronRight className={estilos.seta} />
                  </header>
                  <Compartilhamento meta={meta} />
                  <Progresso meta={meta} p={p} />
                  <Conquistas p={p} />
                  <p className={estilos.dica}>{dica(meta, p)}</p>
                </button>
              );
            })}
          </div>
        </>
      )}

      <Caixinha
        meta={aberta}
        editavel={editavel}
        aoFechar={() => setAbertaId(null)}
        aoEditar={setEditando}
        aoMovimentar={(tipo) => aberta && setMovimentando({ meta: aberta, tipo })}
      />
      <JanelaMeta
        meta={editando}
        aoFechar={() => setEditando(null)}
        aoExcluir={() => setAbertaId(null)}
      />
      <JanelaMovimento alvo={movimentando} aoFechar={() => setMovimentando(null)} />
    </>
  );
}

/** Uma faixa que mostra o esforço de todas as metas juntas. */
function Resumo({ metas, dia }: { metas: Meta[]; dia: string }) {
  const ativas = metas.filter((m) => m.ativa);
  const progressos = ativas.map((m) => progressoMeta(m, dia));
  const guardado = ativas.reduce((s, m) => s + m.guardado, 0);
  const noMes = progressos.reduce((s, p) => s + p.guardadoNoMes, 0);
  const sequencia = Math.max(0, ...progressos.map((p) => p.sequencia));
  const alcancadas = progressos.filter((p) => p.falta === 0).length;

  return (
    <section className={estilos.resumo} aria-label="Resumo das metas">
      <div>
        <small>Guardado nas metas</small>
        <strong>{formatarReais(guardado)}</strong>
      </div>
      <div>
        <small>Neste mês</small>
        <strong className={noMes > 0 ? estilos.entrada : undefined}>
          {noMes > 0 ? "+ " : ""}
          {formatarReais(noMes)}
        </strong>
      </div>
      <div>
        <small>Maior sequência</small>
        <strong>
          {sequencia > 0 && <Flame className={estilos.fogo} aria-hidden />}
          {meses(sequencia)}
        </strong>
      </div>
      <div>
        <small>Metas alcançadas</small>
        <strong>
          {alcancadas} de {ativas.length}
        </strong>
      </div>
    </section>
  );
}

/** "Com Bia" (sua, compartilhada) ou "De Maria" (de outra pessoa, compartilhada com você). */
function Compartilhamento({ meta }: { meta: Meta }) {
  if (!meta.souDono) {
    return (
      <span className={estilos.compartilhada}>
        <Users aria-hidden /> De {meta.dono.nome}
      </span>
    );
  }
  if (!meta.participantes.length) return null;
  return (
    <span className={estilos.compartilhada}>
      <Users aria-hidden /> Com {meta.participantes.map((p) => p.nome).join(", ")}
    </span>
  );
}

/** Barra com as marcas de 25, 50 e 75%. */
function Progresso({ meta, p }: { meta: Meta; p: ProgressoMeta }) {
  return (
    <>
      <div className={estilos.valores}>
        <strong>{formatarReais(meta.guardado)}</strong>
        <span>de {formatarReais(meta.valorAlvo)}</span>
        <b className={estilos.percentual}>{p.percentual}%</b>
      </div>
      <div
        className={estilos.trilho}
        role="progressbar"
        aria-valuenow={p.percentual}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${p.percentual}%` }} />
        {MARCOS_META.slice(0, -1).map((m) => (
          <i
            key={m}
            style={{ left: `${m}%` }}
            className={p.percentual >= m ? estilos.passou : ""}
          />
        ))}
      </div>
    </>
  );
}

/** Pequenas vitórias: meses seguidos guardando e o que já entrou neste mês. */
function Conquistas({ p }: { p: ProgressoMeta }) {
  if (!p.sequencia && p.guardadoNoMes <= 0) return null;
  return (
    <div className={estilos.conquistas}>
      {p.sequencia > 0 && (
        <span className={estilos.selo}>
          <Flame aria-hidden /> {meses(p.sequencia)} seguidos
        </span>
      )}
      {p.guardadoNoMes > 0 && (
        <span className={estilos.selo}>
          <PiggyBank aria-hidden /> + {formatarReais(p.guardadoNoMes)} este mês
        </span>
      )}
    </div>
  );
}

/** A meta aberta, como a caixinha do banco: saldo, marcos, ritmo, quem guardou e o histórico. */
function Caixinha(props: {
  meta: Meta | null;
  editavel: boolean;
  aoFechar: () => void;
  aoEditar: (meta: Meta) => void;
  aoMovimentar: (tipo: TipoMovimentoMeta) => void;
}) {
  const { meta, editavel, aoFechar, aoEditar, aoMovimentar } = props;
  const excluirMovimento = useExcluirMovimentoMeta();
  const { data: eu } = useSessao();
  const { message, modal } = App.useApp();
  const p = meta && progressoMeta(meta, hoje());
  const compartilhada = !!meta && (!meta.souDono || meta.participantes.length > 0);

  return (
    <Drawer
      open={!!meta}
      onClose={aoFechar}
      title={meta?.nome}
      size={460}
      extra={
        meta?.souDono &&
        editavel && (
          <Button type="text" onClick={() => aoEditar(meta)}>
            Editar
          </Button>
        )
      }
    >
      {meta && p && (
        <div className={estilos.caixinha}>
          <Compartilhamento meta={meta} />
          <Progresso meta={meta} p={p} />
          <p className={estilos.dica}>{dica(meta, p)}</p>

          <ol className={estilos.marcos} aria-label="Marcos da meta">
            {MARCOS_META.map((m) => (
              <li key={m} className={p.percentual >= m ? estilos.alcancado : ""}>
                <Trophy aria-hidden />
                {m}%
              </li>
            ))}
          </ol>

          <dl className={estilos.numeros}>
            <div>
              <dt>Neste mês</dt>
              <dd>{formatarReais(p.guardadoNoMes)}</dd>
            </div>
            <div>
              <dt>Média por mês</dt>
              <dd>{formatarReais(p.ritmo)}</dd>
            </div>
            <div>
              <dt>Sequência</dt>
              <dd>{meses(p.sequencia)}</dd>
            </div>
            <div>
              <dt>{p.necessarioPorMes ? "Por mês até o prazo" : "Chega lá em"}</dt>
              <dd>
                {p.necessarioPorMes
                  ? formatarReais(p.necessarioPorMes)
                  : p.previsao
                    ? mesPorExtenso(p.previsao)
                    : "—"}
              </dd>
            </div>
          </dl>

          {editavel && (
            <div className={estilos.botoes}>
              <Button type="primary" onClick={() => aoMovimentar("aporte")}>
                Guardar
              </Button>
              <Button disabled={meta.guardado <= 0} onClick={() => aoMovimentar("retirada")}>
                Retirar
              </Button>
            </div>
          )}

          {compartilhada && p.porPessoa.length > 0 && (
            <>
              <h3 className={estilos.subtitulo}>Quem guardou</h3>
              <ul className={estilos.pessoas}>
                {p.porPessoa.map(({ pessoa, total }) => (
                  <li key={pessoa.id}>
                    <span>{pessoa.id === eu?.id ? "Você" : pessoa.nome}</span>
                    <strong>{formatarReais(total)}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}

          {meta.souDono && editavel && <Compartilhar meta={meta} />}

          <h3 className={estilos.subtitulo}>Histórico</h3>
          {meta.movimentos.length === 0 ? (
            <p className={estilos.dica}>
              Nada guardado ainda. O primeiro passo é o mais importante.
            </p>
          ) : (
            <ul className={estilos.movimentos}>
              {meta.movimentos.map((m) => (
                <li key={m.id}>
                  <span>
                    {formatarData(m.data)} ·{" "}
                    {m.observacao ?? (m.tipo === "aporte" ? "Guardado" : "Retirado")}
                    {compartilhada && ` · ${m.autor.id === eu?.id ? "você" : m.autor.nome}`}
                  </span>
                  <strong className={m.tipo === "aporte" ? estilos.entrada : estilos.saida}>
                    {m.tipo === "aporte" ? "+ " : "− "}
                    {formatarReais(m.valor)}
                  </strong>
                  {/* Quem registrou desfaz o seu; o dono da meta, qualquer um. */}
                  {editavel && (meta.souDono || m.autor.id === eu?.id) ? (
                    <Button
                      size="small"
                      type="text"
                      aria-label="Apagar movimento"
                      icon={<Trash2 className={estilos.icone} />}
                      onClick={() =>
                        modal.confirm({
                          title: "Apagar este registro?",
                          content: "Só some da meta. As contas não mudam.",
                          okText: "Apagar",
                          okButtonProps: { danger: true },
                          cancelText: "Cancelar",
                          onOk: () =>
                            excluirMovimento
                              .mutateAsync(m.id)
                              .catch((erro: Error) => message.error(erro.message)),
                        })
                      }
                    />
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Drawer>
  );
}

/** O dono escolhe quem mais vê a caixinha e guarda nela. */
function Compartilhar({ meta }: { meta: Meta }) {
  const { data: usuarios, isPending } = useUsuariosParaCompartilhar(true);
  const compartilhar = useCompartilharMeta();
  const { message } = App.useApp();
  // Sem outros usuários no Prumo, não há com quem compartilhar.
  if (!isPending && !usuarios?.length && !meta.participantes.length) return null;

  return (
    <>
      <h3 className={estilos.subtitulo}>Compartilhar</h3>
      <p className={estilos.dica}>
        Quem estiver aqui vê a caixinha e pode guardar e retirar. Só você edita e exclui.
      </p>
      <Select
        mode="multiple"
        allowClear
        loading={isPending || compartilhar.isPending}
        placeholder="Escolha as pessoas"
        value={meta.participantes.map((p) => p.id)}
        // Quem já participa continua na lista, mesmo se o usuário foi desativado.
        options={[
          ...meta.participantes.filter((p) => !usuarios?.some((u) => u.id === p.id)),
          ...(usuarios ?? []),
        ].map((u) => ({ value: u.id, label: u.nome }))}
        onChange={(usuarioIds: string[]) =>
          compartilhar.mutate(
            { id: meta.id, usuarioIds },
            { onError: (erro) => message.error(erro.message) },
          )
        }
      />
    </>
  );
}

function JanelaMeta(props: {
  meta: Meta | "nova" | null;
  aoFechar: () => void;
  aoExcluir: () => void;
}) {
  const { meta, aoFechar, aoExcluir } = props;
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
          message.success(existente ? "Meta atualizada." : "Meta criada. Bora guardar!");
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
                onOk: () =>
                  excluir.mutateAsync(existente.id).then(() => {
                    aoFechar();
                    aoExcluir();
                  }),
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
          <Form.Item
            label="Até quando"
            name="prazo"
            extra="Opcional. Com prazo, o Prumo diz quanto guardar por mês."
          >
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
  const antes = alvo && progressoMeta(alvo.meta, hoje());

  function enviar(valores: MovimentoMetaInput) {
    if (!alvo || !antes) return;
    const dados = validarFormulario(form, movimentoMetaSchema, {
      ...valores,
      tipo: alvo.tipo,
      observacao: valores.observacao ?? null,
    });
    if (!dados) return;
    movimentar.mutate(
      { id: alvo.meta.id, dados },
      {
        onSuccess: (meta) => {
          // Passou de um marco? Comemora; senão, só confirma.
          const marco = progressoMeta(meta, hoje()).marco;
          if (aporte && marco && marco !== antes.marco) {
            message.success(
              marco === 100
                ? `Meta alcançada! ${meta.nome} chegou a 100%.`
                : `Você chegou a ${marco}% de ${meta.nome}. Continue assim!`,
            );
          } else {
            message.success(aporte ? "Valor guardado na meta." : "Valor retirado da meta.");
          }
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
        // Guardando numa meta com prazo, já sugere o que falta do mês para seguir no plano.
        initialValues={{
          valor: aporte && antes ? sugestao(antes) : null,
          data: hoje(),
          observacao: null,
        }}
        onFinish={enviar}
        style={{ marginTop: 16 }}
      >
        <div className={estilosForm.linha}>
          <Form.Item
            label="Valor"
            name="valor"
            extra={
              aporte && antes && sugestao(antes) ? "O que falta este mês para o plano." : undefined
            }
          >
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
