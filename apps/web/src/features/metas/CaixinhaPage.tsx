import {
  evolucaoMeta,
  MARCOS_META,
  type Meta,
  type MovimentoMetaInput,
  movimentoMetaSchema,
  type ProgressoMeta,
  progressoMeta,
  type TipoMovimentoMeta,
} from "@prumo/shared";
import { App, Button, Empty, Form, Input, Result, Segmented, Select, Skeleton } from "antd";
import { Pencil, Trash2, Trophy } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { LinkVoltar } from "../../components/PaginaCadastro.tsx";
import { formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useSessao } from "../auth/api.ts";
import { usePodeAqui } from "../auth/permissoes.ts";
import { IconeCategoriaVisual } from "../categorias/visual.tsx";
import {
  useCompartilharMeta,
  useDefinirMinhaParte,
  useExcluirMovimentoMeta,
  useMetas,
  useMovimentarMeta,
  useUsuariosParaCompartilhar,
} from "./api.ts";
import {
  Compartilhamento,
  Conquistas,
  corDa,
  dica,
  meses,
  mesPorExtenso,
  Progresso,
  sugestao,
} from "./componentes.tsx";
import estilos from "./MetasPage.module.css";

/** A caixinha aberta: progresso, guardar e retirar, evolução, marcos, quem guardou e histórico. */
export function CaixinhaPage() {
  const { id } = useParams();
  const { data: metas, isPending } = useMetas();
  // Guardar/retirar, editar e compartilhar são liberados um a um no grupo.
  const editavel = usePodeAqui("guardar");
  const podeEditar = usePodeAqui("editar");
  const podeCompartilhar = usePodeAqui("compartilhar");
  const meta = metas?.find((m) => m.id === id);

  if (isPending) return <Skeleton active />;
  if (!meta) {
    return (
      <Result
        status="404"
        title="Meta não encontrada"
        subTitle="Ela pode ter sido excluída ou deixado de ser compartilhada com você."
        extra={
          <Link to="/metas">
            <Button type="primary">Voltar para Metas</Button>
          </Link>
        }
      />
    );
  }

  const p = progressoMeta(meta, hoje());
  const compartilhada = !meta.souDono || meta.participantes.length > 0;

  return (
    <div style={corDa(meta)}>
      <LinkVoltar para="/metas" rotulo="Metas" />

      <section className={estilos.heroi}>
        <header className={estilos.heroiTopo}>
          <IconeCategoriaVisual icone={meta.icone} cor={meta.cor} tamanho={56} />
          <div className={estilos.titulo}>
            <h1>{meta.nome}</h1>
            {meta.motivo && <p className={estilos.motivo}>“{meta.motivo}”</p>}
            <Compartilhamento meta={meta} />
          </div>
          {meta.souDono && podeEditar && (
            <Link to={`/metas/${meta.id}/editar`}>
              <Button icon={<Pencil aria-hidden />}>Editar</Button>
            </Link>
          )}
        </header>
        <Progresso meta={meta} p={p} grande />
        <p className={estilos.dica}>{dica(meta, p)}</p>
        <Conquistas p={p} />
      </section>

      <div className={estilos.colunas}>
        <div className={estilos.coluna}>
          <Numeros meta={meta} p={p} />
          <Evolucao meta={meta} />
          <Historico meta={meta} compartilhada={compartilhada} editavel={editavel} />
        </div>
        <div className={estilos.coluna}>
          {editavel && <Movimentar meta={meta} p={p} />}
          <Marcos p={p} />
          {compartilhada && <CadaUm meta={meta} p={p} editavel={editavel} />}
          {meta.souDono && podeCompartilhar && <Compartilhar meta={meta} />}
        </div>
      </div>
    </div>
  );
}

function Painel({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className={estilos.painel}>
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

function Numeros({ meta, p }: { meta: Meta; p: ProgressoMeta }) {
  const itens = [
    { rotulo: "Falta", valor: formatarReais(p.falta) },
    { rotulo: "Neste mês", valor: formatarReais(p.guardadoNoMes) },
    { rotulo: "Média por mês", valor: formatarReais(p.ritmo), detalhe: "últimos 3 meses" },
    { rotulo: "Sequência", valor: meses(p.sequencia), detalhe: "guardando todo mês" },
    p.necessarioPorMes
      ? {
          rotulo: "Por mês até o prazo",
          valor: formatarReais(p.necessarioPorMes),
          detalhe: meta.prazo ? `até ${formatarData(meta.prazo)}` : undefined,
        }
      : {
          rotulo: "Chega lá em",
          valor: p.falta === 0 ? "Já chegou!" : p.previsao ? mesPorExtenso(p.previsao) : "—",
          detalhe: p.previsao ? "no ritmo atual" : undefined,
        },
  ];
  return (
    <dl className={estilos.numeros}>
      {itens.map((i) => (
        <div key={i.rotulo}>
          <dt>{i.rotulo}</dt>
          <dd>{i.valor}</dd>
          {i.detalhe && <small>{i.detalhe}</small>}
        </div>
      ))}
    </dl>
  );
}

/** O total guardado ao fim de cada mês, com a linha do alvo. */
function Evolucao({ meta }: { meta: Meta }) {
  const meses12 = evolucaoMeta(meta, hoje(), 12);
  const teto = Math.max(meta.valorAlvo, ...meses12.map((m) => m.acumulado), 1);
  if (!meta.movimentos.length) {
    return (
      <Painel titulo="Evolução">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="O gráfico aparece no primeiro valor guardado."
        />
      </Painel>
    );
  }
  return (
    <Painel titulo="Evolução">
      <div className={estilos.grafico} role="img" aria-label="Total guardado mês a mês">
        <i className={estilos.linhaAlvo} style={{ bottom: `${(meta.valorAlvo / teto) * 100}%` }}>
          <span>Alvo {formatarReais(meta.valorAlvo)}</span>
        </i>
        {meses12.map((m) => (
          <div
            key={m.mes}
            className={estilos.barra}
            title={`${mesPorExtenso(m.mes)}: ${formatarReais(m.acumulado)} guardado (${m.liquido >= 0 ? "+" : "−"} ${formatarReais(Math.abs(m.liquido))} no mês)`}
          >
            <span
              style={{ height: `${(Math.max(0, m.acumulado) / teto) * 100}%` }}
              className={m.liquido > 0 ? estilos.cresceu : undefined}
            />
            <small>{mesPorExtenso(m.mes).slice(0, 3)}</small>
          </div>
        ))}
      </div>
      <p className={estilos.legenda}>Barras mais fortes: meses em que você guardou.</p>
    </Painel>
  );
}

function Marcos({ p }: { p: ProgressoMeta }) {
  return (
    <Painel titulo="Marcos">
      <ol className={estilos.marcos}>
        {MARCOS_META.map((m) => {
          const data = p.datasMarcos[m];
          return (
            <li key={m} className={data ? estilos.alcancado : ""}>
              <Trophy aria-hidden />
              <strong>{m}%</strong>
              <small>{data ? formatarData(data) : "a caminho"}</small>
            </li>
          );
        })}
      </ol>
    </Painel>
  );
}

/**
 * Numa caixinha compartilhada: quanto cada um guardou e, se quiser, a meta de cada um.
 * Com metas individuais, o alvo da caixinha é a soma delas.
 */
function CadaUm({ meta, p, editavel }: { meta: Meta; p: ProgressoMeta; editavel: boolean }) {
  const { data: eu } = useSessao();
  const definir = useDefinirMinhaParte();
  const { message } = App.useApp();
  const [valor, setValor] = useState<number | null>(null);
  const pessoas = [meta.dono, ...meta.participantes];
  const guardadoDe = (id: string) => p.porPessoa.find((x) => x.pessoa.id === id)?.total ?? 0;
  const parteDe = (id: string) => meta.partes.find((x) => x.pessoa.id === id)?.valorAlvo ?? null;
  const minha = eu ? parteDe(eu.id) : null;

  function salvar(valorAlvo: number | null) {
    definir.mutate(
      { id: meta.id, valorAlvo },
      {
        onSuccess: () => {
          message.success(valorAlvo ? "Sua meta foi salva." : "Sua meta saiu da caixinha.");
          setValor(null);
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Painel titulo="Cada um">
      <ul className={estilos.pessoas}>
        {pessoas.map((pessoa) => {
          const guardado = guardadoDe(pessoa.id);
          const parte = parteDe(pessoa.id);
          const base = parte ?? Math.max(1, ...pessoas.map((x) => guardadoDe(x.id)));
          return (
            <li key={pessoa.id}>
              <div>
                <span>{pessoa.id === eu?.id ? "Você" : pessoa.nome}</span>
                <strong>
                  {formatarReais(guardado)}
                  {parte && <small> de {formatarReais(parte)}</small>}
                </strong>
              </div>
              <i style={{ width: `${Math.min(100, (Math.max(0, guardado) / base) * 100)}%` }} />
            </li>
          );
        })}
      </ul>
      {editavel && (
        <div className={estilos.minhaParte}>
          <label htmlFor="minha-parte">Minha meta nesta caixinha</label>
          <div>
            <CampoDinheiro
              id="minha-parte"
              value={valor ?? minha ?? undefined}
              onChange={(v) => setValor(v ?? null)}
            />
            <Button
              type="primary"
              loading={definir.isPending}
              disabled={!valor || valor === minha}
              onClick={() => salvar(valor)}
            >
              Salvar
            </Button>
            {minha && (
              <Button type="text" onClick={() => salvar(null)}>
                Remover
              </Button>
            )}
          </div>
          <small>
            {meta.partes.length
              ? "O alvo da caixinha é a soma das metas de cada um."
              : "Opcional: cada um diz quanto quer juntar e o alvo vira a soma."}
          </small>
        </div>
      )}
    </Painel>
  );
}

/** Guardar ou retirar direto na tela, sem janela. */
function Movimentar({ meta, p }: { meta: Meta; p: ProgressoMeta }) {
  const [form] = Form.useForm<MovimentoMetaInput>();
  const [tipo, setTipo] = useState<TipoMovimentoMeta>("aporte");
  const movimentar = useMovimentarMeta();
  const { message } = App.useApp();
  const aporte = tipo === "aporte";
  const sugerido = sugestao(p);

  function enviar(valores: MovimentoMetaInput) {
    const dados = validarFormulario(form, movimentoMetaSchema, {
      ...valores,
      tipo,
      observacao: valores.observacao ?? null,
    });
    if (!dados) return;
    movimentar.mutate(
      { id: meta.id, dados },
      {
        onSuccess: (nova) => {
          // Passou de um marco? Comemora; senão, só confirma.
          const marco = progressoMeta(nova, hoje()).marco;
          if (aporte && marco && marco !== p.marco) {
            message.success(
              marco === 100
                ? `Meta alcançada! ${nova.nome} chegou a 100%.`
                : `Você chegou a ${marco}% de ${nova.nome}. Continue assim!`,
            );
          } else {
            message.success(aporte ? "Valor guardado na meta." : "Valor retirado da meta.");
          }
          form.resetFields();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Painel titulo="Guardar ou retirar">
      <Segmented<TipoMovimentoMeta>
        block
        value={tipo}
        onChange={setTipo}
        options={[
          { value: "aporte", label: "Guardar" },
          { value: "retirada", label: "Retirar", disabled: meta.guardado <= 0 },
        ]}
        className={estilos.tipoMovimento}
      />
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ valor: null, data: hoje(), observacao: null }}
        onFinish={enviar}
      >
        <Form.Item
          label="Valor"
          name="valor"
          extra={
            aporte && sugerido ? (
              <button
                type="button"
                className={estilos.sugestao}
                onClick={() => form.setFieldValue("valor", sugerido)}
              >
                Usar {formatarReais(sugerido)}: o que falta este mês para o plano
              </button>
            ) : !aporte ? (
              `Disponível: ${formatarReais(meta.guardado)}`
            ) : undefined
          }
        >
          <CampoDinheiro />
        </Form.Item>
        <Form.Item label="Data" name="data">
          <Input type="date" />
        </Form.Item>
        <Form.Item label="Observação" name="observacao">
          <Input maxLength={200} placeholder="Opcional" />
        </Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          block
          danger={!aporte}
          loading={movimentar.isPending}
        >
          {aporte ? "Guardar" : "Retirar"}
        </Button>
      </Form>
    </Painel>
  );
}

/** O dono escolhe quem mais vê a caixinha e guarda nela. */
function Compartilhar({ meta }: { meta: Meta }) {
  const { data: usuarios, isPending } = useUsuariosParaCompartilhar(true);
  const compartilhar = useCompartilharMeta();
  const { message } = App.useApp();
  // Quem já participa continua na lista, mesmo se o usuário foi desativado.
  const opcoes = [
    ...meta.participantes.filter((p) => !usuarios?.some((u) => u.id === p.id)),
    ...(usuarios ?? []),
  ];

  return (
    <Painel titulo="Compartilhar">
      <p className={estilos.dica}>
        Escolha quem também vê esta caixinha e pode guardar e retirar. Só você edita e exclui.
      </p>
      {!isPending && !opcoes.length ? (
        <p className={estilos.dica}>Ainda não há outros usuários no Prumo.</p>
      ) : (
        <Select
          mode="multiple"
          allowClear
          className={estilos.selecaoPessoas}
          loading={isPending || compartilhar.isPending}
          placeholder="Só você (não compartilhada)"
          value={meta.participantes.map((p) => p.id)}
          options={opcoes.map((u) => ({ value: u.id, label: u.nome }))}
          onChange={(usuarioIds: string[]) =>
            compartilhar.mutate(
              { id: meta.id, usuarioIds },
              {
                onSuccess: () =>
                  message.success(
                    usuarioIds.length
                      ? "Compartilhamento atualizado."
                      : "Agora só você vê esta caixinha.",
                  ),
                onError: (erro) => message.error(erro.message),
              },
            )
          }
        />
      )}
    </Painel>
  );
}

type FiltroHistorico = "todos" | TipoMovimentoMeta;

function Historico(props: { meta: Meta; compartilhada: boolean; editavel: boolean }) {
  const { meta, compartilhada, editavel } = props;
  const excluirMovimento = useExcluirMovimentoMeta();
  const { data: eu } = useSessao();
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const [filtro, setFiltro] = useState<FiltroHistorico>("todos");
  const lista = meta.movimentos.filter((m) => filtro === "todos" || m.tipo === filtro);

  return (
    <section className={estilos.painel}>
      <header className={estilos.painelTopo}>
        <h2>Histórico</h2>
        <Segmented<FiltroHistorico>
          size="small"
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: "todos", label: "Todos" },
            { value: "aporte", label: "Guardados" },
            { value: "retirada", label: "Retirados" },
          ]}
        />
      </header>
      {lista.length === 0 ? (
        <p className={estilos.dica}>
          {meta.movimentos.length
            ? "Nada com esse filtro."
            : "Nada guardado ainda. O primeiro passo é o mais importante."}
        </p>
      ) : (
        <ul className={estilos.movimentos}>
          {lista.map((m) => (
            <li key={m.id}>
              <span className={estilos.data}>{formatarData(m.data)}</span>
              <span className={estilos.descricao}>
                {m.observacao ?? (m.tipo === "aporte" ? "Guardado" : "Retirado")}
                {compartilhada && <small>{m.autor.id === eu?.id ? "você" : m.autor.nome}</small>}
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
                  aria-label="Apagar registro"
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
      {!meta.ativa && meta.souDono && (
        <Button type="link" onClick={() => navigate(`/metas/${meta.id}/editar`)}>
          Esta meta está pausada. Reativar
        </Button>
      )}
    </section>
  );
}
