import { centavosSchema, dataSchema } from "./dinheiro.ts";
import {
  CLASSIFICACOES_LANCAMENTO,
  type ClassificacaoLancamento,
  NATUREZAS_LANCAMENTO,
  type NaturezaLancamento,
} from "./lancamentos.ts";
import { z } from "./zod.ts";

export const FREQUENCIAS_RECORRENCIA = ["mensal", "anual"] as const;
export type FrequenciaRecorrencia = (typeof FREQUENCIAS_RECORRENCIA)[number];

export const NOMES_FREQUENCIA_RECORRENCIA: Record<FrequenciaRecorrencia, string> = {
  mensal: "Todo mês",
  anual: "Todo ano",
};

/** Quantos meses à frente as ocorrências já ficam criadas (aparecem em A pagar e no Dashboard). */
export const MESES_A_FRENTE = 2;

const texto = (maximo: number) => z.string().trim().max(maximo);

/** O que pode mudar depois de criada: vale para as próximas ocorrências ainda não pagas. */
const editaveis = {
  descricao: texto(150).min(1, "Informe a descrição."),
  categoriaId: z.uuid("Selecione a categoria."),
  pessoaId: z.uuid().nullable(),
  classificacao: z.enum(CLASSIFICACOES_LANCAMENTO, "Selecione a classificação."),
  observacao: texto(1000)
    .nullable()
    .transform((t) => t || null),
  /** Valor estimado de cada ocorrência, em centavos. */
  valor: centavosSchema.min(1, "O valor precisa ser maior que zero."),
  /** Última data em que pode ocorrer. Vazio: sem fim. */
  fim: dataSchema.nullable(),
};

export const recorrenciaSchema = z
  .object({
    natureza: z.enum(NATUREZAS_LANCAMENTO, "Selecione receita ou despesa."),
    ...editaveis,
    frequencia: z.enum(FREQUENCIAS_RECORRENCIA, "Selecione a frequência."),
    /** Dia do vencimento; em meses mais curtos, vira o último dia do mês. */
    dia: z.int("Informe o dia.").min(1, "Dia de 1 a 31.").max(31, "Dia de 1 a 31."),
    /** Só na anual: o mês do vencimento (1 a 12). */
    mes: z.int().min(1).max(12).nullable(),
    /** A partir de quando: a primeira ocorrência é a primeira data a partir daqui. */
    inicio: dataSchema,
  })
  .strict()
  .refine((r) => (r.frequencia === "anual") === (r.mes !== null), {
    message: "Selecione o mês.",
    path: ["mes"],
  })
  .refine((r) => !r.fim || r.fim >= r.inicio, {
    message: "O fim não pode ser antes do início.",
    path: ["fim"],
  });

/** Frequência, dia e início não mudam: para isso, encerre e crie outra. */
export const recorrenciaEdicaoSchema = z.object({ ...editaveis, ativa: z.boolean() }).strict();

export type RecorrenciaInput = z.input<typeof recorrenciaSchema>;
export type RecorrenciaDados = z.output<typeof recorrenciaSchema>;
export type RecorrenciaEdicaoInput = z.input<typeof recorrenciaEdicaoSchema>;
export type RecorrenciaEdicaoDados = z.output<typeof recorrenciaEdicaoSchema>;

export interface Recorrencia {
  id: string;
  natureza: NaturezaLancamento;
  descricao: string;
  categoriaId: string;
  pessoaId: string | null;
  classificacao: ClassificacaoLancamento;
  observacao: string | null;
  valor: number;
  frequencia: FrequenciaRecorrencia;
  dia: number;
  mes: number | null;
  inicio: string;
  fim: string | null;
  ativa: boolean;
  /** Próxima data ainda não paga, se houver. */
  proxima: string | null;
}

const doisDigitos = (n: number) => String(n).padStart(2, "0");

/** Até quando gerar: o último dia do mês daqui a MESES_A_FRENTE ("este mês e os próximos 2"). */
export function limiteDeGeracao(hoje: string): string {
  const [ano, mes] = hoje.split("-").map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(ano, mes + MESES_A_FRENTE, 0));
  return ultimo.toISOString().slice(0, 10);
}

/** Data do vencimento num mês: o dia pedido ou o último dia, se o mês for mais curto. */
function noMes(ano: number, mes: number, dia: number): string {
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${doisDigitos(mes)}-${doisDigitos(Math.min(dia, ultimo))}`;
}

/**
 * Datas das ocorrências de `inicio` até `ate` (e até o fim da regra), em ordem.
 * Ex.: mensal dia 31 a partir de 2026-01-10 → 2026-01-31, 2026-02-28, 2026-03-31...
 */
export function ocorrencias(
  regra: Pick<Recorrencia, "frequencia" | "dia" | "mes" | "inicio" | "fim">,
  ate: string,
): string[] {
  const limite = regra.fim && regra.fim < ate ? regra.fim : ate;
  const [anoInicio, mesInicio] = regra.inicio.split("-").map(Number) as [number, number];
  const passo = regra.frequencia === "mensal" ? 1 : 12;
  let ano = anoInicio;
  let mes = regra.frequencia === "mensal" ? mesInicio : (regra.mes ?? 1);
  const datas: string[] = [];
  for (;;) {
    const data = noMes(ano, mes, regra.dia);
    if (data > limite) return datas;
    if (data >= regra.inicio) datas.push(data);
    mes += passo;
    while (mes > 12) {
      mes -= 12;
      ano += 1;
    }
  }
}
