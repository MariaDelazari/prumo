import { centavosSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

export const NATUREZAS_LANCAMENTO = ["despesa", "receita"] as const;
export type NaturezaLancamento = (typeof NATUREZAS_LANCAMENTO)[number];

export const NOMES_NATUREZA_LANCAMENTO: Record<NaturezaLancamento, string> = {
  despesa: "Despesa",
  receita: "Receita",
};

/** Fixa se repete todo mês com valor parecido (aluguel); variável muda (mercado). */
export const CLASSIFICACOES_LANCAMENTO = ["fixa", "variavel"] as const;
export type ClassificacaoLancamento = (typeof CLASSIFICACOES_LANCAMENTO)[number];

export const NOMES_CLASSIFICACAO_LANCAMENTO: Record<ClassificacaoLancamento, string> = {
  fixa: "Fixa",
  variavel: "Variável",
};

/** Situação gravável da parcela. "Vencida" não entra: depende do dia de hoje e é calculada na tela. */
export const SITUACOES_PARCELA = ["pendente", "parcial", "paga", "cancelada"] as const;
export type SituacaoParcela = (typeof SITUACOES_PARCELA)[number];

export const MAXIMO_PARCELAS = 360;

const valorPositivo = centavosSchema.min(1, "O valor precisa ser maior que zero.");
const texto = (maximo: number) => z.string().trim().max(maximo);
const opcional = (maximo: number) =>
  texto(maximo)
    .nullable()
    .transform((t) => t || null);

/** Campos do lançamento em si, iguais na criação e na edição. */
const cabecalho = {
  descricao: texto(150).min(1, "Informe a descrição."),
  data: dataSchema,
  categoriaId: z.uuid("Selecione a categoria."),
  pessoaId: z.uuid().nullable(),
  classificacao: z.enum(CLASSIFICACOES_LANCAMENTO, "Selecione a classificação."),
  observacao: opcional(1000),
};

/** Pagamento ou recebimento de uma parcela (baixa). Pode ser parcial. */
export const baixaSchema = z
  .object({
    contaId: z.uuid("Selecione a conta."),
    formaPagamentoId: z.uuid().nullable(),
    data: dataSchema,
    valor: valorPositivo,
  })
  .strict();

export const lancamentoSchema = z
  .object({
    natureza: z.enum(NATUREZAS_LANCAMENTO, "Selecione receita ou despesa."),
    ...cabecalho,
    parcelas: z
      .array(z.object({ vencimento: dataSchema, valor: valorPositivo }).strict())
      .min(1, "Informe ao menos uma parcela.")
      .max(MAXIMO_PARCELAS, `No máximo ${MAXIMO_PARCELAS} parcelas.`),
    /** "Já pago": quita a 1ª parcela inteira na mesma operação. */
    pagamento: baixaSchema.omit({ valor: true }).nullable(),
  })
  .strict();

/** Edição: o lançamento e o vencimento/valor das parcelas que já existem. */
export const lancamentoEdicaoSchema = z
  .object({
    ...cabecalho,
    parcelas: z
      .array(z.object({ id: z.uuid(), vencimento: dataSchema, valor: valorPositivo }).strict())
      .min(1)
      .max(MAXIMO_PARCELAS),
    /** Versão que estava na tela: se outra aba salvou antes, a edição é recusada. */
    versao: z.int().min(1),
  })
  .strict();

export const motivoSchema = z.object({ motivo: texto(500).min(3, "Explique o motivo.") }).strict();

export const cancelamentoSchema = motivoSchema.extend({ versao: z.int().min(1) }).strict();

/** Período e filtros da listagem de parcelas. */
export const filtroParcelasSchema = z
  .object({
    de: dataSchema.optional(),
    ate: dataSchema.optional(),
    /** Só as que ainda têm saldo a pagar/receber (não pagas e não canceladas). */
    pendentes: z.enum(["true", "false"]).optional(),
  })
  .strict();

export type LancamentoInput = z.input<typeof lancamentoSchema>;
export type LancamentoDados = z.output<typeof lancamentoSchema>;
export type LancamentoEdicaoInput = z.input<typeof lancamentoEdicaoSchema>;
export type LancamentoEdicaoDados = z.output<typeof lancamentoEdicaoSchema>;
export type BaixaInput = z.infer<typeof baixaSchema>;
export type FiltroParcelas = z.infer<typeof filtroParcelasSchema>;

export interface Baixa {
  id: string;
  contaId: string;
  formaPagamentoId: string | null;
  data: string;
  valor: number;
  anuladaEm: string | null;
  motivoAnulacao: string | null;
}

export interface Parcela {
  id: string;
  numero: number;
  vencimento: string;
  valor: number;
  valorPago: number;
  situacao: SituacaoParcela;
}

export interface Lancamento {
  id: string;
  natureza: NaturezaLancamento;
  descricao: string;
  data: string;
  categoriaId: string;
  pessoaId: string | null;
  classificacao: ClassificacaoLancamento;
  observacao: string | null;
  valorTotal: number;
  canceladoEm: string | null;
  motivoCancelamento: string | null;
  versao: number;
  /** Preenchido quando foi gerado por uma recorrência. */
  recorrenciaId: string | null;
  parcelas: (Parcela & { baixas: Baixa[] })[];
}

/** Linha das listagens (a pagar, a receber...): uma parcela com o essencial do lançamento. */
export interface ParcelaLista extends Parcela {
  lancamentoId: string;
  natureza: NaturezaLancamento;
  descricao: string;
  categoriaId: string;
  pessoaId: string | null;
  recorrenciaId: string | null;
  totalParcelas: number;
}

export function situacaoParcela(p: {
  valor: number;
  valorPago: number;
  canceladaEm: unknown;
}): SituacaoParcela {
  if (p.canceladaEm) return "cancelada";
  if (p.valorPago >= p.valor) return "paga";
  return p.valorPago > 0 ? "parcial" : "pendente";
}

/** Soma meses mantendo o dia; se o mês não tem o dia (31/01 + 1 mês), usa o último dia dele. */
export function somarMeses(data: string, meses: number): string {
  const [ano, mes, dia] = data.split("-").map(Number) as [number, number, number];
  const total = ano * 12 + (mes - 1) + meses;
  const novoAno = Math.floor(total / 12);
  const novoMes = (total % 12) + 1;
  const ultimoDia = new Date(Date.UTC(novoAno, novoMes, 0)).getUTCDate();
  const doisDigitos = (n: number) => String(n).padStart(2, "0");
  return `${novoAno}-${doisDigitos(novoMes)}-${doisDigitos(Math.min(dia, ultimoDia))}`;
}

/**
 * Divide o total em parcelas mensais. Os centavos que sobram da divisão vão para as
 * primeiras parcelas (R$ 100 em 3× = 33,34 + 33,33 + 33,33), então a soma bate sempre.
 */
export function gerarParcelas(
  totalCentavos: number,
  quantidade: number,
  primeiroVencimento: string,
): { vencimento: string; valor: number }[] {
  const base = Math.floor(totalCentavos / quantidade);
  const sobra = totalCentavos - base * quantidade;
  return Array.from({ length: quantidade }, (_, i) => ({
    vencimento: somarMeses(primeiroVencimento, i),
    valor: base + (i < sobra ? 1 : 0),
  }));
}
