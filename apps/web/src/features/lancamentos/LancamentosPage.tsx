import {
  type Ajuste,
  type EmprestimoFeito,
  type Fatura,
  type Lancamento,
  faltaNaFatura,
  situacaoFatura,
  ehEmprestimo,
  NOMES_NATUREZA_LANCAMENTO,
  pagamentoSai,
  type ParcelaLista,
  type Recorrencia,
  somarMeses,
  type Transferencia,
} from "@prumo/shared";
import { App, Button, Dropdown, Grid, Select } from "antd";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Repeat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileUp,
  MoreHorizontal,
  Pencil,
  Scale,
  Trash2,
  XCircle,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { NomeTabela, normalizar, TabelaCadastro } from "../../components/TabelaCadastro.tsx";
import { useAcesso } from "../auth/permissoes.ts";
import {
  formatarData,
  formatarReais,
  hoje,
  nomeMes,
  periodoDoMes,
  somarDias,
} from "../../lib/formatos.ts";
import { useCartoes, useFaturas } from "../cartoes/api.ts";
import { type AlvoFatura, JanelaPagarFatura } from "../cartoes/JanelaPagarFatura.tsx";
import { EtiquetaFatura, tituloFatura } from "../cartoes/situacao.tsx";
import { useCategorias } from "../categorias/api.ts";
import { useContas } from "../contas/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import { useAjustes } from "../ajustes/api.ts";
import { useRecorrencias } from "../recorrencias/api.ts";
import { quandoRepete, situacaoRecorrencia } from "../recorrencias/descricao.ts";
import { useTransferencias } from "../transferencias/api.ts";
import { api } from "../../lib/http.ts";
import {
  useCancelarLancamento,
  useEmprestimosFeitos,
  useExcluirLancamento,
  useParcelas,
} from "./api.ts";
import { JanelaMotivo } from "./JanelaMotivo.tsx";
import { type AlvoBaixa, JanelaBaixa } from "./JanelaBaixa.tsx";
import estilos from "./LancamentosPage.module.css";
import {
  acaoBaixa,
  EtiquetaSituacao,
  EtiquetaMovimento,
  emAberto,
  situacaoNaTela,
} from "./situacao.tsx";

/**
 * Uma linha da lista: a parcela de um lançamento, uma transferência entre contas, um ajuste
 * de saldo ou (no filtro Recorrentes) a regra de uma conta recorrente.
 * `ativa` apaga a linha (cancelada, estornada, recorrência desativada).
 */
type Linha =
  | (ParcelaLista & { tipo: "parcela"; ativa: boolean })
  | (Transferencia & { tipo: "transferencia"; ativa: boolean })
  | (Ajuste & { tipo: "ajuste"; ativa: boolean })
  | (EmprestimoFeito & { tipo: "emprestimo"; ativa: boolean })
  | (Recorrencia & { tipo: "recorrencia" })
  | (Fatura & { tipo: "fatura"; ativa: boolean });

const ehParcela = (l: Linha): l is Extract<Linha, { tipo: "parcela" }> => l.tipo === "parcela";
const dataDa = (l: Linha) =>
  l.tipo === "parcela" || l.tipo === "fatura"
    ? l.vencimento
    : l.tipo === "recorrencia"
      ? (l.proxima ?? "")
      : l.data;

/** Fatura com valor ainda a pagar. */
const faturaEmAberto = (l: Linha) => l.tipo === "fatura" && faltaNaFatura(l) > 0;

/** As abas: tudo, o que sai (a pagar) e o que entra (a receber). */
const ABAS = [
  { chave: "todos", rotulo: "Todos" },
  { chave: "pagar", rotulo: "A pagar" },
  { chave: "receber", rotulo: "A receber" },
] as const;
type Aba = (typeof ABAS)[number]["chave"];

const SITUACOES = [
  { value: "todas", label: "Qualquer situação" },
  { value: "abertas", label: "Em aberto" },
  { value: "vencidas", label: "Vencidas" },
  { value: "pagas", label: "Pagas" },
  { value: "canceladas", label: "Canceladas" },
] as const;
type Situacao = (typeof SITUACOES)[number]["value"];

const TIPOS = [
  { value: "todos", label: "Todos os tipos" },
  { value: "contas", label: "Contas" },
  { value: "recorrentes", label: "Contas recorrentes" },
  { value: "emprestimos", label: "Empréstimos" },
  { value: "faturas", label: "Faturas do cartão" },
  { value: "transferencias", label: "Transferências" },
  { value: "ajustes", label: "Ajustes de saldo" },
] as const;
type Tipo = (typeof TIPOS)[number]["value"];

/**
 * A busca procura pelo começo das palavras: "al" acha "Aluguel" e "Alimentação", não "Mensal".
 * Com mais de uma palavra, todas precisam aparecer ("aluguel casa").
 */
export function combinaComBusca(textos: (string | null | undefined | false)[], busca: string) {
  const termos = normalizar(busca).split(/\s+/).filter(Boolean);
  if (!termos.length) return true;
  const palavras = normalizar(textos.filter((x): x is string => typeof x === "string").join(" "))
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return termos.every((termo) => palavras.some((palavra) => palavra.startsWith(termo)));
}

/** Título e explicação de cada lista (cada uma é um item do menu Lançamentos). */
const CABECALHOS: Record<Aba, { titulo: string; descricao: string }> = {
  pagar: {
    titulo: "Contas a pagar",
    descricao: "O que sai do seu bolso: contas, compras, faturas e o que você deve.",
  },
  receber: {
    titulo: "Contas a receber",
    descricao: "O que entra: salário, vendas e o que te devem.",
  },
  todos: {
    titulo: "Lançamentos",
    descricao: "Tudo do mês: a pagar, a receber, transferências e ajustes.",
  },
};

/** De que lado o dinheiro anda: sai (a pagar) ou entra (a receber). Movimentos ficam só em Todos. */
function aceitaAba(aba: Aba, l: Linha): boolean {
  if (aba === "todos") return true;
  const sai =
    l.tipo === "parcela"
      ? pagamentoSai(l.natureza)
      : l.tipo === "fatura"
        ? true
        : l.tipo === "recorrencia"
          ? l.natureza === "despesa"
          : null;
  return sai !== null && sai === (aba === "pagar");
}

function aceitaSituacao(situacao: Situacao, l: Linha): boolean {
  switch (situacao) {
    case "todas":
    case "vencidas": // já vêm só as vencidas
      return true;
    case "abertas":
      return (ehParcela(l) && emAberto(l)) || faturaEmAberto(l);
    case "pagas":
      return (ehParcela(l) && l.situacao === "paga") || (l.tipo === "fatura" && l.pago >= l.total);
    case "canceladas":
      return ehParcela(l) && l.situacao === "cancelada";
  }
}

function aceitaTipo(tipo: Tipo, l: Linha): boolean {
  switch (tipo) {
    case "todos":
    case "recorrentes": // já vêm só as regras
      return true;
    case "contas":
      return ehParcela(l) && !ehEmprestimo(l.natureza);
    case "emprestimos":
      return l.tipo === "emprestimo" || (ehParcela(l) && ehEmprestimo(l.natureza));
    case "faturas":
      return l.tipo === "fatura";
    case "transferencias":
      return l.tipo === "transferencia";
    case "ajustes":
      return l.tipo === "ajuste";
  }
}

/** Endereços antigos (avisos, Dashboard): `filtro=vencidos` vira situação; `faturas`, tipo. */
const FILTRO_ANTIGO: Record<string, { situacao?: Situacao; tipo?: Tipo }> = {
  vencidos: { situacao: "vencidas" },
  pagos: { situacao: "pagas" },
  faturas: { tipo: "faturas" },
  transferencias: { tipo: "transferencias" },
  ajustes: { tipo: "ajustes" },
  emprestimos: { tipo: "emprestimos" },
  recorrentes: { tipo: "recorrentes" },
};

/** O botão de cadastrar acompanha a aba e o tipo: em "A pagar", já abre uma conta a pagar. */
function novoDa(aba: Aba, tipo: Tipo): { rotulo: string; para: string } {
  if (tipo === "transferencias") {
    return { rotulo: "Nova transferência", para: "/lancamentos/transferencias/nova" };
  }
  if (tipo === "ajustes") return { rotulo: "Novo ajuste", para: "/lancamentos/ajustes/novo" };
  const emprestimo = tipo === "emprestimos";
  if (aba === "receber") {
    return {
      rotulo: "Nova conta a receber",
      para: `/lancamentos/novo?natureza=${emprestimo ? "emprestimo_concedido" : "receita"}&pago=nao`,
    };
  }
  return {
    rotulo: aba === "pagar" ? "Nova conta a pagar" : "Nova conta",
    para: `/lancamentos/novo?natureza=${emprestimo ? "emprestimo_tomado" : "despesa"}${aba === "pagar" ? "&pago=nao" : ""}`,
  };
}

const falta = (p: ParcelaLista) => p.valor - p.valorPago;

/** Compras no cartão não aparecem uma a uma: estão dentro das faturas. */
const deParcelas = (parcelas: ParcelaLista[] | undefined): Linha[] | undefined =>
  parcelas
    ?.filter((p) => !p.cartaoId)
    .map((p) => ({ ...p, tipo: "parcela", ativa: p.situacao !== "cancelada" }));

/** Faturas sem nenhum gasto não aparecem. */
const deFaturas = (faturas: Fatura[] | undefined): Linha[] =>
  (faturas ?? [])
    .filter((f) => f.total > 0)
    .map((f) => ({ ...f, tipo: "fatura" as const, ativa: true }));

export function LancamentosPage() {
  const navigate = useNavigate();
  const pode = useAcesso();
  const [parametros, setParametros] = useSearchParams();
  // Vindo de outra tela (ex.: "Ver lançamentos" de uma conta), a busca já chega preenchida.
  const [busca, setBusca] = useState(() => parametros.get("busca") ?? "");
  const [alvo, setAlvo] = useState<AlvoBaixa | null>(null);
  const [alvoFatura, setAlvoFatura] = useState<AlvoFatura | null>(null);
  const [cancelando, setCancelando] = useState<{ id: string; parcelas: number } | null>(null);
  const cancelar = useCancelarLancamento();
  const excluir = useExcluirLancamento();
  const { message, modal } = App.useApp();
  const dia = hoje();
  // No celular a data vai para baixo da descrição, para a tabela caber sem rolar.
  const celular = !Grid.useBreakpoint().sm;

  // Mês e filtro ficam no endereço: ao voltar de um lançamento, a tela é a mesma.
  // "Todos os meses" (mes=todos): a lista sem período; os cartões ficam no mês atual.
  const todosOsMeses = parametros.get("mes") === "todos";
  const mes = parametros.get("mes")?.match(/^\d{4}-\d{2}$/)?.[0] ?? dia.slice(0, 7);
  const antigo = FILTRO_ANTIGO[parametros.get("filtro") ?? ""] ?? {};
  const aba: Aba = ABAS.find((a) => a.chave === parametros.get("filtro"))?.chave ?? "todos";
  const situacao: Situacao =
    SITUACOES.find((x) => x.value === parametros.get("situacao"))?.value ??
    antigo.situacao ??
    "todas";
  const tipo: Tipo =
    TIPOS.find((x) => x.value === parametros.get("tipo"))?.value ?? antigo.tipo ?? "todos";
  const categoria = parametros.get("categoria") ?? "";
  const mudar = (novos: Mudanca & { mes?: string; categoria?: string }) => {
    const proximos = { mes, filtro: aba, situacao, tipo, categoria, ...novos };
    if (!proximos.categoria) delete (proximos as { categoria?: string }).categoria;
    setParametros(proximos, { replace: true });
  };
  // Buscando ou escolhendo uma categoria, a lista procura em todos os meses
  // (os cartões do topo continuam mostrando o mês aberto).
  const buscando = normalizar(busca) !== "" || !!categoria || todosOsMeses;

  const { de, ate } = periodoDoMes(mes);
  const periodo = buscando ? {} : { de, ate };
  const parcelasDoMes = useParcelas({ de, ate });
  const parcelasDaLista = useParcelas(periodo);
  const transferencias = useTransferencias(periodo);
  const ajustes = useAjustes(periodo);
  const emprestimos = useEmprestimosFeitos(periodo);
  // Vencidos não dependem do mês: tudo o que ficou para trás e segue em aberto.
  const vencidos = useParcelas({ ate: somarDias(dia, -1), pendentes: "true" });
  const faturasDoMes = useFaturas({ de, ate });
  const faturasDaLista = useFaturas(periodo);
  const faturasVencidas = useFaturas({ ate: somarDias(dia, -1), pendentes: "true" });
  const { data: cartoes } = useCartoes();

  // Recorrentes também não dependem do mês: são as regras, não os lançamentos.
  const recorrencias = useRecorrencias();

  const doMes: Linha[] | undefined =
    parcelasDaLista.data &&
    transferencias.data &&
    ajustes.data &&
    faturasDaLista.data &&
    emprestimos.data
      ? [
          ...(deParcelas(parcelasDaLista.data) ?? []),
          ...deFaturas(faturasDaLista.data),
          ...transferencias.data.map((t) => ({
            ...t,
            tipo: "transferencia" as const,
            ativa: !t.anuladaEm,
          })),
          ...ajustes.data.map((a) => ({ ...a, tipo: "ajuste" as const, ativa: !a.anuladaEm })),
          ...emprestimos.data.map((e) => ({
            ...e,
            tipo: "emprestimo" as const,
            ativa: !e.anuladaEm,
          })),
        ].sort((a, b) => dataDa(a).localeCompare(dataDa(b)))
      : undefined;
  const novo = novoDa(aba, tipo);
  const emVencidos = situacao === "vencidas";
  const emRecorrentes = tipo === "recorrentes";
  const semMes = emVencidos || emRecorrentes || buscando;
  const atual: Linha[] | undefined = emVencidos
    ? vencidos.data &&
      faturasVencidas.data && [
        ...(deParcelas(vencidos.data) ?? []),
        ...deFaturas(faturasVencidas.data),
      ]
    : emRecorrentes
      ? recorrencias.data?.map((r) => ({ ...r, tipo: "recorrencia" as const }))
      : doMes;
  const consultas = emVencidos
    ? [vencidos, faturasVencidas]
    : emRecorrentes
      ? [recorrencias]
      : [parcelasDaLista, transferencias, ajustes, faturasDaLista, emprestimos];
  const comErro = consultas.some((c) => c.isError);
  const tentarDeNovo = () => consultas.forEach((c) => c.refetch());

  const { data: categorias } = useCategorias();
  const { data: pessoas } = usePessoas();
  const { data: contas } = useContas();
  // Subcategoria aparece com a mãe: "Moradia › Aluguel".
  const nomeCategoria = (id: string | null) => {
    const categoria = categorias?.find((c) => c.id === id);
    const mae = categoria?.paiId && categorias?.find((c) => c.id === categoria.paiId);
    return mae ? `${mae.nome} › ${categoria.nome}` : (categoria?.nome ?? "");
  };
  const nomePessoa = (id: string | null) => (id && pessoas?.find((p) => p.id === id)?.nome) || "";
  // Principais e subcategorias ("Moradia › Aluguel"); escolher a principal traz as subcategorias.
  const opcoesDeCategoria = (categorias ?? [])
    .filter((c) => c.ativa)
    .map((c) => ({ value: c.id, label: nomeCategoria(c.id) }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  const nomeConta = (id: string) => contas?.find((c) => c.id === id)?.nome ?? "";
  const cartaoDe = (id: string) => cartoes?.find((c) => c.id === id);
  const titulo = (l: Linha) =>
    l.tipo === "transferencia"
      ? (l.descricao ?? "Transferência")
      : l.tipo === "ajuste"
        ? "Ajuste de saldo"
        : l.tipo === "fatura"
          ? tituloFatura(cartaoDe(l.cartaoId)?.nome ?? "do cartão", l.competencia)
          : l.descricao;
  const detalhe = (l: Linha) => {
    switch (l.tipo) {
      case "parcela":
        return [
          // Empréstimo não tem categoria: mostra o tipo ("Emprestei").
          ehEmprestimo(l.natureza)
            ? NOMES_NATUREZA_LANCAMENTO[l.natureza]
            : nomeCategoria(l.categoriaId),
          l.totalParcelas > 1 && `Parcela ${l.numero} de ${l.totalParcelas}`,
          l.recorrenciaId && "Recorrente",
        ];
      case "transferencia":
        return [`${nomeConta(l.contaOrigemId)} → ${nomeConta(l.contaDestinoId)}`];
      case "ajuste":
        return [nomeConta(l.contaId), l.justificativa];
      case "emprestimo":
        return [
          l.natureza === "emprestimo_concedido"
            ? `Saiu de ${nomeConta(l.contaId)}`
            : `Entrou em ${nomeConta(l.contaId)}`,
        ];
      case "recorrencia":
        return [quandoRepete(l), nomeCategoria(l.categoriaId)];
      case "fatura": {
        const final = cartaoDe(l.cartaoId)?.final;
        return [final && `Final ${final}`, `Fecha em ${formatarData(l.fechamento)}`];
      }
    }
  };
  const pessoaDa = (l: Linha) =>
    l.tipo === "parcela" || l.tipo === "recorrencia" || l.tipo === "emprestimo"
      ? nomePessoa(l.pessoaId)
      : "";

  // A categoria escolhida inclui as subcategorias dela.
  const daCategoria = (l: Linha) => {
    if (!categoria) return true;
    const id = l.tipo === "parcela" || l.tipo === "recorrencia" ? l.categoriaId : null;
    return !!id && (id === categoria || categorias?.find((c) => c.id === id)?.paiId === categoria);
  };
  // Situação, tipo e categoria valem para todas as abas (e para a contagem delas).
  const daSelecao = atual?.filter(
    (l) => aceitaSituacao(situacao, l) && aceitaTipo(tipo, l) && daCategoria(l),
  );
  const linhas = daSelecao?.filter(
    (l) => aceitaAba(aba, l) && combinaComBusca([titulo(l), ...detalhe(l), pessoaDa(l)], busca),
  );
  const filtrando = situacao !== "todas" || tipo !== "todos" || !!categoria || buscando;
  const abertas = linhas?.filter(ehParcela).filter(emAberto) ?? [];
  /** Em aberto que sai (a pagar) ou que entra (a receber). */
  const total = (sai: boolean) =>
    abertas
      .filter((p) => pagamentoSai(p.natureza) === sai)
      .reduce((soma, p) => soma + falta(p), 0) +
    // Faturas são sempre a pagar.
    (sai
      ? (linhas ?? []).reduce((soma, l) => soma + (l.tipo === "fatura" ? faltaNaFatura(l) : 0), 0)
      : 0);

  // Cada operação aparece só para quem tem a ação liberada no grupo.
  const mais = [
    pode("lancamentos", "transferir") && {
      key: "/lancamentos/transferencias/nova",
      label: "Transferência entre contas",
      icon: <ArrowLeftRight className={estilos.iconeBotao} aria-hidden />,
    },
    pode("lancamentos", "ajustar") && {
      key: "/lancamentos/ajustes/novo",
      label: "Ajuste de saldo",
      icon: <Scale className={estilos.iconeBotao} aria-hidden />,
    },
    pode("lancamentos", "importar") && {
      key: "/lancamentos/importar",
      label: "Importar extrato (OFX)",
      icon: <FileUp className={estilos.iconeBotao} aria-hidden />,
    },
  ].filter((item) => !!item);
  const podePagar = pode("lancamentos", "pagar");
  const podeEditar = pode("lancamentos", "editar");
  const podeCancelar = pode("lancamentos", "cancelar");

  /** Editar e cancelar no menu "⋯" da linha (cancelar só sem nada pago no lançamento). */
  const menuDa = (l: Extract<Linha, { tipo: "parcela" }>) => [
    ...(podeEditar ? [{ key: "editar", label: "Editar", icon: <Pencil aria-hidden /> }] : []),
    ...(podeCancelar && l.situacao !== "cancelada" && !l.lancamentoComPagamento
      ? [{ key: "cancelar", label: "Cancelar", icon: <XCircle aria-hidden />, danger: true }]
      : []),
    ...(podeCancelar && !l.lancamentoComPagamento
      ? [{ key: "excluir", label: "Excluir", icon: <Trash2 aria-hidden />, danger: true }]
      : []),
  ];

  /** Lançou errado: some de vez (confirma antes, sem pedir motivo). */
  function confirmarExclusao(l: Extract<Linha, { tipo: "parcela" }>) {
    modal.confirm({
      title: `Excluir "${l.descricao}"?`,
      content:
        l.totalParcelas > 1
          ? `Exclui o lançamento inteiro, com as ${l.totalParcelas} parcelas. Some de tudo; fica só um registro nos Logs.`
          : "Some de tudo: listas, totais e relatórios. Fica só um registro nos Logs.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Voltar",
      onOk: () =>
        excluir.mutateAsync(l.lancamentoId).then(
          () => message.success("Lançamento excluído."),
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <>
      <CabecalhoPagina
        icone={
          aba === "pagar" ? (
            <ArrowUpRight />
          ) : aba === "receber" ? (
            <ArrowDownLeft />
          ) : (
            <ArrowLeftRight />
          )
        }
        titulo={CABECALHOS[aba].titulo}
        descricao={CABECALHOS[aba].descricao}
      />
      <ResumoDoMes
        parcelas={deParcelas(parcelasDoMes.data)?.filter(ehParcela)}
        faturas={faturasDoMes.data}
        vencidas={[...(deParcelas(vencidos.data) ?? []), ...deFaturas(faturasVencidas.data)]}
        aoEscolher={mudar}
      />
      <TabelaCadastro<Linha>
        extra={
          <>
            <Select<Situacao>
              aria-label="Situação"
              className={estilos.filtroSelect}
              value={situacao}
              onChange={(v) => mudar({ situacao: v })}
              options={[...SITUACOES]}
              popupMatchSelectWidth={false}
            />
            <Select<Tipo>
              aria-label="Tipo"
              className={estilos.filtroSelect}
              value={tipo}
              onChange={(v) => mudar({ tipo: v })}
              options={[...TIPOS]}
              popupMatchSelectWidth={false}
            />
            <Select<string>
              aria-label="Categoria"
              className={estilos.filtroSelect}
              placeholder="Todas as categorias"
              allowClear
              showSearch
              optionFilterProp="label"
              value={categoria || undefined}
              onChange={(v) => mudar({ categoria: v ?? "" })}
              options={opcoesDeCategoria}
              popupMatchSelectWidth={false}
            />
            {buscando && !emVencidos && !emRecorrentes && (
              <span className={estilos.todosOsMeses}>
                {todosOsMeses ? "Todos os meses" : "Buscando em todos os meses"}
              </span>
            )}
            {filtrando && (
              <Button
                type="link"
                onClick={() => {
                  setBusca("");
                  mudar({ situacao: "todas", tipo: "todos", categoria: "", mes: dia.slice(0, 7) });
                }}
              >
                Limpar filtros
              </Button>
            )}
            {!semMes && (
              <div className={estilos.mes}>
                <Button
                  type="text"
                  icon={<ChevronLeft />}
                  aria-label="Mês anterior"
                  onClick={() => mudar({ mes: somarMeses(de, -1).slice(0, 7) })}
                />
                <button
                  type="button"
                  className={estilos.nomeMes}
                  title="Voltar para o mês atual"
                  onClick={() => mudar({ mes: dia.slice(0, 7) })}
                >
                  {nomeMes(mes)}
                </button>
                <Button
                  type="text"
                  icon={<ChevronRight />}
                  aria-label="Próximo mês"
                  onClick={() => mudar({ mes: somarMeses(de, 1).slice(0, 7) })}
                />
              </div>
            )}
            {!emVencidos && !emRecorrentes && (
              <Button
                type="link"
                onClick={() => mudar({ mes: todosOsMeses ? dia.slice(0, 7) : "todos" })}
              >
                {todosOsMeses ? "Voltar ao mês" : "Todos os meses"}
              </Button>
            )}
          </>
        }
        busca={{
          valor: busca,
          aoMudar: setBusca,
          placeholder: "Buscar descrição, categoria, pessoa ou conta",
        }}
        acoes={
          <>
            {/* As regras do que se repete (aluguel, internet, salário), do lado da tela aberta. */}
            <Button
              type={emRecorrentes ? "primary" : "default"}
              ghost={emRecorrentes}
              icon={<Repeat className={estilos.iconeBotao} aria-hidden />}
              onClick={() =>
                mudar({ tipo: emRecorrentes ? "todos" : "recorrentes", situacao: "todas" })
              }
            >
              {emRecorrentes ? "Voltar ao mês" : "Recorrentes"}
            </Button>
            {!!mais.length && (
              <Dropdown
                trigger={["click"]}
                menu={{ items: mais, onClick: ({ key }) => navigate(key) }}
              >
                <Button>
                  Mais <ChevronDown className={estilos.iconeBotao} aria-hidden />
                </Button>
              </Dropdown>
            )}
          </>
        }
        novo={{ rotulo: novo.rotulo, aoClicar: () => navigate(novo.para) }}
        dados={linhas}
        contagem={["item", "itens"]}
        erro={
          comErro
            ? { titulo: "Não foi possível carregar os lançamentos", aoTentarDeNovo: tentarDeNovo }
            : null
        }
        vazio={
          emVencidos
            ? "Nada vencido. Tudo em dia!"
            : emRecorrentes
              ? "Nenhuma conta recorrente. Crie pelo botão Mais."
              : `Nada lançado em ${nomeMes(mes)}.`
        }
        aoAbrir={(l) =>
          navigate(
            l.tipo === "parcela" || l.tipo === "emprestimo"
              ? `/lancamentos/${l.lancamentoId}`
              : l.tipo === "transferencia"
                ? `/lancamentos/transferencias/${l.id}`
                : l.tipo === "ajuste"
                  ? `/lancamentos/ajustes/${l.id}`
                  : l.tipo === "fatura"
                    ? `/lancamentos/faturas/${l.id}`
                    : `/lancamentos/recorrencias/${l.id}`,
          )
        }
        rodape={
          abertas.length > 0 && (
            <div className={estilos.totais}>
              <span>
                A pagar <strong className={estilos.saida}>{formatarReais(total(true))}</strong>
              </span>
              <span>
                A receber <strong className={estilos.entrada}>{formatarReais(total(false))}</strong>
              </span>
            </div>
          )
        }
        colunas={[
          {
            // Nas recorrentes, a próxima data em aberto.
            title: emRecorrentes ? "Próxima" : "Data",
            key: "data",
            responsive: ["sm"],
            render: (_, l) =>
              dataDa(l) && (
                <NomeTabela
                  nome={formatarData(dataDa(l))}
                  detalhe={
                    ehParcela(l) && l.vencimento === dia && emAberto(l) ? "Vence hoje" : undefined
                  }
                />
              ),
          },
          {
            title: "Descrição",
            key: "descricao",
            render: (_, l) => (
              <NomeTabela
                nome={titulo(l)}
                detalhe={[celular && dataDa(l) && formatarData(dataDa(l)), ...detalhe(l)]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ),
          },
          {
            title: "Pessoa",
            key: "pessoa",
            responsive: ["lg"],
            render: (_, l) => pessoaDa(l),
          },
          {
            title: "Situação",
            key: "situacao",
            responsive: ["sm"],
            render: (_, l) =>
              ehParcela(l) ? (
                <EtiquetaSituacao situacao={situacaoNaTela(l, dia)} natureza={l.natureza} />
              ) : l.tipo === "fatura" ? (
                <EtiquetaFatura situacao={situacaoFatura(l, dia)} />
              ) : l.tipo === "recorrencia" ? (
                <EtiquetaMovimento
                  estornado={situacaoRecorrencia(l, dia) !== "Ativa"}
                  rotulo={situacaoRecorrencia(l, dia)}
                />
              ) : l.tipo === "emprestimo" ? (
                <EtiquetaMovimento
                  estornado={!!l.anuladaEm}
                  rotulo={l.anuladaEm ? "Cancelado" : NOMES_NATUREZA_LANCAMENTO[l.natureza]}
                />
              ) : (
                <EtiquetaMovimento
                  estornado={!!l.anuladaEm}
                  rotulo={
                    l.tipo === "transferencia"
                      ? l.anuladaEm
                        ? "Estornada"
                        : "Transferência"
                      : l.anuladaEm
                        ? "Estornado"
                        : "Ajuste"
                  }
                />
              ),
          },
          {
            title: "Valor",
            key: "valor",
            align: "right",
            render: (_, l) =>
              l.tipo === "parcela" || l.tipo === "recorrencia" ? (
                <div className={estilos.valor}>
                  <strong className={pagamentoSai(l.natureza) ? estilos.saida : estilos.entrada}>
                    {pagamentoSai(l.natureza) ? "− " : "+ "}
                    {formatarReais(l.valor)}
                  </strong>
                  {ehParcela(l) && l.situacao === "parcial" && (
                    <small>Falta {formatarReais(falta(l))}</small>
                  )}
                  {/* No celular a coluna Situação some: a etiqueta vem embaixo do valor. */}
                  {celular && ehParcela(l) && (
                    <EtiquetaSituacao situacao={situacaoNaTela(l, dia)} natureza={l.natureza} />
                  )}
                </div>
              ) : l.tipo === "fatura" ? (
                <div className={estilos.valor}>
                  <strong className={estilos.saida}>− {formatarReais(l.total)}</strong>
                  {l.pago > 0 && faltaNaFatura(l) > 0 && (
                    <small>Falta {formatarReais(faltaNaFatura(l))}</small>
                  )}
                  {celular && <EtiquetaFatura situacao={situacaoFatura(l, dia)} />}
                </div>
              ) : l.tipo === "emprestimo" ? (
                // O emprestado só sai e volta: não é despesa nem receita, valor sem cor.
                <div className={estilos.valor}>
                  <strong>
                    {l.natureza === "emprestimo_concedido" ? "− " : "+ "}
                    {formatarReais(l.valor)}
                  </strong>
                </div>
              ) : (
                // Transferência e ajuste não são receita nem despesa: valor sem cor.
                <div className={estilos.valor}>
                  <strong>
                    {l.tipo === "ajuste" && (l.direcao === "entrada" ? "+ " : "− ")}
                    {formatarReais(l.valor)}
                  </strong>
                </div>
              ),
          },
          {
            title: "Ações",
            key: "acoes",
            responsive: ["sm"],
            align: "right",
            width: 150,
            render: (_, l) => (
              // O clique nos botões não abre a linha.
              <span className={estilos.acoesLinha} onClick={(e) => e.stopPropagation()}>
                {botaoPagar(l)}
                {l.tipo === "parcela" && menuDa(l).length > 0 && (
                  <Dropdown
                    trigger={["click"]}
                    menu={{
                      items: menuDa(l),
                      onClick: ({ key }) =>
                        key === "editar"
                          ? navigate(`/lancamentos/${l.lancamentoId}`)
                          : key === "excluir"
                            ? confirmarExclusao(l)
                            : setCancelando({ id: l.lancamentoId, parcelas: l.totalParcelas }),
                    }}
                  >
                    <Button
                      type="text"
                      icon={<MoreHorizontal aria-hidden />}
                      aria-label="Mais ações"
                    />
                  </Dropdown>
                )}
              </span>
            ),
          },
        ]}
      />
      <JanelaBaixa alvo={alvo} aoFechar={() => setAlvo(null)} />
      <JanelaPagarFatura alvo={alvoFatura} aoFechar={() => setAlvoFatura(null)} />
      <JanelaMotivo
        pedido={
          cancelando && {
            titulo: "Cancelar lançamento",
            explicacao:
              cancelando.parcelas > 1
                ? `Cancela o lançamento inteiro, com as ${cancelando.parcelas} parcelas. Elas ficam apagadas na lista e deixam de contar nos totais. O motivo fica no histórico.`
                : "O lançamento fica apagado na lista e deixa de contar nos totais. O motivo fica no histórico.",
            botao: "Cancelar lançamento",
          }
        }
        aoConfirmar={async (motivo, chave) => {
          if (!cancelando) return;
          try {
            // A versão vem na hora: cancela o que está gravado agora, não o da lista.
            const { versao } = await api<Lancamento>(`/lancamentos/${cancelando.id}`);
            await cancelar.mutateAsync({ chave, id: cancelando.id, motivo, versao });
            message.success("Lançamento cancelado.");
          } catch (erro) {
            message.error((erro as Error).message);
            throw erro;
          }
        }}
        aoFechar={() => setCancelando(null)}
      />
    </>
  );

  /** Pagar (ou receber) o que está em aberto; fatura paga-se pela fatura. */
  function botaoPagar(l: Linha) {
    return !podePagar
      ? null
      : l.tipo === "fatura"
        ? faltaNaFatura(l) > 0 && (
            <Button
              onClick={() =>
                setAlvoFatura({
                  faturaId: l.id,
                  titulo: titulo(l),
                  falta: faltaNaFatura(l),
                  contaId: cartaoDe(l.cartaoId)?.contaId ?? null,
                })
              }
            >
              Pagar
            </Button>
          )
        : ehParcela(l) &&
          emAberto(l) && (
            <Button
              onClick={() =>
                setAlvo({
                  parcelaId: l.id,
                  natureza: l.natureza,
                  titulo:
                    l.totalParcelas > 1
                      ? `${l.descricao} (${l.numero}/${l.totalParcelas})`
                      : l.descricao,
                  falta: falta(l),
                })
              }
            >
              {acaoBaixa(l.natureza)}
            </Button>
          );
  }
}

type Mudanca = { filtro?: Aba; situacao?: Situacao; tipo?: Tipo };

/**
 * O mês num relance: quanto há a pagar e a receber (e quanto já foi), o que está vencido e
 * o saldo previsto. Cada cartão leva à lista certa.
 */
function ResumoDoMes(props: {
  parcelas: Extract<Linha, { tipo: "parcela" }>[] | undefined;
  faturas: Fatura[] | undefined;
  vencidas: Linha[];
  aoEscolher: (mudanca: Mudanca) => void;
}) {
  const { parcelas, faturas, vencidas, aoEscolher } = props;
  if (!parcelas || !faturas) return null;
  const validas = parcelas.filter((p) => p.situacao !== "cancelada");
  const lado = (sai: boolean) => {
    const doLado = validas.filter((p) => pagamentoSai(p.natureza) === sai);
    const faturasDoLado = sai ? faturas.filter((f) => f.total > 0) : [];
    return {
      total:
        doLado.reduce((s, p) => s + p.valor, 0) + faturasDoLado.reduce((s, f) => s + f.total, 0),
      feito:
        doLado.reduce((s, p) => s + p.valorPago, 0) +
        faturasDoLado.reduce((s, f) => s + Math.min(f.pago, f.total), 0),
    };
  };
  const pagar = lado(true);
  const receber = lado(false);
  const valorVencido = vencidas.reduce(
    (s, l) => s + (ehParcela(l) ? falta(l) : l.tipo === "fatura" ? faltaNaFatura(l) : 0),
    0,
  );
  const saldo = receber.total - pagar.total;
  const parte = (feito: number, total: number) => (total ? Math.round((feito / total) * 100) : 0);

  return (
    <div className={estilos.resumo}>
      <CartaoResumo
        tom="saida"
        icone={<ArrowUpRight aria-hidden />}
        rotulo="A pagar no mês"
        valor={formatarReais(pagar.total - pagar.feito)}
        detalhe={`${formatarReais(pagar.feito)} pago de ${formatarReais(pagar.total)}`}
        progresso={parte(pagar.feito, pagar.total)}
        aoClicar={() => aoEscolher({ filtro: "pagar", situacao: "abertas", tipo: "todos" })}
      />
      <CartaoResumo
        tom="entrada"
        icone={<ArrowDownLeft aria-hidden />}
        rotulo="A receber no mês"
        valor={formatarReais(receber.total - receber.feito)}
        detalhe={`${formatarReais(receber.feito)} recebido de ${formatarReais(receber.total)}`}
        progresso={parte(receber.feito, receber.total)}
        aoClicar={() => aoEscolher({ filtro: "receber", situacao: "abertas", tipo: "todos" })}
      />
      <CartaoResumo
        tom={vencidas.length ? "alerta" : "calmo"}
        icone={vencidas.length ? <AlertTriangle aria-hidden /> : <CheckCircle2 aria-hidden />}
        rotulo="Vencidas"
        valor={vencidas.length ? formatarReais(valorVencido) : "Nenhuma"}
        detalhe={
          vencidas.length
            ? `${vencidas.length} ${vencidas.length === 1 ? "conta" : "contas"} de meses anteriores`
            : "Nada atrasado de meses anteriores"
        }
        etiqueta={vencidas.length ? "Resolver agora" : "Em dia"}
        aoClicar={() => aoEscolher({ filtro: "todos", situacao: "vencidas", tipo: "todos" })}
      />
      <CartaoResumo
        tom={saldo < 0 ? "saida" : "saldo"}
        icone={<Scale aria-hidden />}
        rotulo="Saldo previsto do mês"
        valor={formatarReais(saldo)}
        detalhe="A receber menos a pagar"
        etiqueta={saldo < 0 ? "Falta no mês" : "Sobra no mês"}
        aoClicar={() => aoEscolher({ filtro: "todos", situacao: "todas", tipo: "todos" })}
      />
    </div>
  );
}

/** Um cartão do resumo: ícone na cor do tom, valor em destaque e, se houver, quanto já foi. */
function CartaoResumo(props: {
  tom: "saida" | "entrada" | "alerta" | "calmo" | "saldo";
  icone: ReactNode;
  rotulo: string;
  valor: string;
  detalhe: string;
  /** Rodapé: a barra de quanto já foi, ou uma etiqueta curta. */
  progresso?: number;
  etiqueta?: string;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      className={`${estilos.cartaoResumo} ${estilos[props.tom]}`}
      onClick={props.aoClicar}
    >
      <span className={estilos.iconeResumo}>{props.icone}</span>
      <small>{props.rotulo}</small>
      <strong>{props.valor}</strong>
      <span className={estilos.detalheResumo}>{props.detalhe}</span>
      <span className={estilos.rodapeResumo}>
        {props.progresso !== undefined ? (
          <>
            <span className={estilos.trilhoResumo}>
              <i style={{ width: `${props.progresso}%` }} />
            </span>
            <b>{props.progresso}%</b>
          </>
        ) : (
          <em className={estilos.etiquetaResumo}>{props.etiqueta}</em>
        )}
        <span className={estilos.verResumo} aria-hidden>
          Ver →
        </span>
      </span>
    </button>
  );
}
