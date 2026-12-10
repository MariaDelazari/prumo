import { centavosSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

const dia = (rotulo: string) =>
  z.int(`Informe o dia de ${rotulo}.`).min(1, "Dia de 1 a 31.").max(31, "Dia de 1 a 31.");

export const cartaoSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(60),
    instituicaoId: z.uuid().nullable(),
    /** Os 4 últimos números, para reconhecer o cartão. */
    final: z
      .string()
      .trim()
      .regex(/^(\d{4})?$/, "Informe os 4 últimos números.")
      .nullable()
      .transform((t) => t || null),
    limite: centavosSchema.min(1, "O limite precisa ser maior que zero.").nullable(),
    diaFechamento: dia("fechamento"),
    diaVencimento: dia("vencimento"),
    /** Conta que costuma pagar a fatura (vem escolhida ao pagar). */
    contaPagamentoId: z.uuid().nullable(),
    ativa: z.boolean(),
  })
  .strict();

export type CartaoInput = z.input<typeof cartaoSchema>;
export type CartaoDados = z.output<typeof cartaoSchema>;

export interface Cartao extends CartaoDados {
  id: string;
  /** Compras lançadas menos o que já foi pago de fatura (o que ainda vai ser cobrado). */
  emAberto: number;
  /** Limite menos o em aberto; sem limite informado, null. */
  disponivel: number | null;
}

/** Pagamento (total ou parcial) de uma fatura. */
export const pagamentoFaturaSchema = z
  .object({
    contaId: z.uuid("Selecione a conta."),
    data: dataSchema,
    valor: centavosSchema.min(1, "O valor precisa ser maior que zero."),
  })
  .strict();

export type PagamentoFaturaInput = z.infer<typeof pagamentoFaturaSchema>;

export const filtroFaturasSchema = z
  .object({
    de: dataSchema.optional(),
    ate: dataSchema.optional(),
    /** Só as que ainda têm valor a pagar. */
    pendentes: z.enum(["true", "false"]).optional(),
    cartaoId: z.uuid().optional(),
  })
  .strict();

export type FiltroFaturas = z.infer<typeof filtroFaturasSchema>;

export interface Fatura {
  id: string;
  cartaoId: string;
  /** Primeiro dia do mês do vencimento: identifica a fatura ("fatura de janeiro"). */
  competencia: string;
  fechamento: string;
  vencimento: string;
  /** Soma das compras (parcelas) desta fatura. */
  compras: number;
  /** O que ficou sem pagar da fatura anterior. */
  saldoAnterior: number;
  total: number;
  pago: number;
  /**
   * O que ficou sem pagar depois do vencimento e passou para a fatura seguinte (vira o saldo
   * anterior dela). Deixa de ser cobrado aqui, para não contar duas vezes.
   */
  transferido: number;
}

/** O que ainda falta pagar nesta fatura. */
export const faltaNaFatura = (f: Fatura) => Math.max(0, f.total - f.pago - f.transferido);

export interface ItemFatura {
  parcelaId: string;
  lancamentoId: string;
  descricao: string;
  data: string;
  categoriaId: string | null;
  numero: number;
  totalParcelas: number;
  valor: number;
}

export interface PagamentoFatura {
  id: string;
  contaId: string;
  data: string;
  valor: number;
  anuladaEm: string | null;
  motivoAnulacao: string | null;
}

export interface FaturaDetalhe extends Fatura {
  itens: ItemFatura[];
  pagamentos: PagamentoFatura[];
}

export const SITUACOES_FATURA = [
  "sem_gastos",
  "aberta",
  "fechada",
  "parcial",
  "paga",
  "vencida",
  "transferida",
] as const;
export type SituacaoFatura = (typeof SITUACOES_FATURA)[number];

/** Aberta até fechar; depois, fechada até pagar (ou vencida, se passou do vencimento). */
export function situacaoFatura(f: Fatura, hoje: string): SituacaoFatura {
  if (f.total === 0) return "sem_gastos";
  if (f.pago >= f.total) return "paga";
  if (f.transferido > 0) return "transferida";
  if (f.vencimento < hoje) return "vencida";
  if (f.pago > 0) return "parcial";
  return f.fechamento <= hoje ? "fechada" : "aberta";
}

const doisDigitos = (n: number) => String(n).padStart(2, "0");

/** O dia pedido no mês, ou o último dia se o mês for mais curto. `mes` pode passar de 12. */
function noMes(ano: number, mes: number, dia: number): string {
  const total = ano * 12 + (mes - 1);
  const a = Math.floor(total / 12);
  const m = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${a}-${doisDigitos(m)}-${doisDigitos(Math.min(dia, ultimo))}`;
}

/**
 * Fatura em que cai a parcela `deslocamento` (0 = a 1ª) de uma compra feita em `dataCompra`.
 * Compra antes do fechamento entra na fatura que fecha naquele mês; no dia do fechamento ou
 * depois, na seguinte. O vencimento é no mesmo mês do fechamento se o dia dele vier depois;
 * se não, no mês seguinte.
 */
export function faturaDaCompra(
  cartao: { diaFechamento: number; diaVencimento: number },
  dataCompra: string,
  deslocamento = 0,
): { competencia: string; fechamento: string; vencimento: string } {
  const [ano, mes] = dataCompra.split("-").map(Number) as [number, number];
  const fechaEsteMes = dataCompra < noMes(ano, mes, cartao.diaFechamento);
  const mesFechamento = mes + (fechaEsteMes ? 0 : 1) + deslocamento;
  const fechamento = noMes(ano, mesFechamento, cartao.diaFechamento);
  const mesVencimento = mesFechamento + (cartao.diaVencimento > cartao.diaFechamento ? 0 : 1);
  const vencimento = noMes(ano, mesVencimento, cartao.diaVencimento);
  return { competencia: `${vencimento.slice(0, 7)}-01`, fechamento, vencimento };
}
