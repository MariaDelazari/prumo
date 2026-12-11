import { centavosSchema, dataRealizadaSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

const justificativa = z.string().trim().min(3, "Explique o motivo do ajuste.").max(500);

/**
 * Ajuste de saldo: você informa o saldo real da conta numa data e o sistema lança
 * a diferença. Corrige o saldo, mas não é receita nem despesa.
 */
export const ajusteSchema = z
  .object({
    contaId: z.uuid("Selecione a conta."),
    data: dataRealizadaSchema,
    /** Saldo que o banco mostra nessa data, em centavos. Pode ser negativo. */
    saldoReal: centavosSchema,
    justificativa,
  })
  .strict();

/** Conta, data e valor não mudam: para corrigir, estorne e faça de novo. */
export const ajusteEdicaoSchema = z.object({ justificativa }).strict();

export const filtroAjustesSchema = z
  .object({ de: dataSchema.optional(), ate: dataSchema.optional() })
  .strict();

export type AjusteInput = z.input<typeof ajusteSchema>;
export type AjusteDados = z.output<typeof ajusteSchema>;
export type AjusteEdicaoInput = z.input<typeof ajusteEdicaoSchema>;
export type FiltroAjustes = z.infer<typeof filtroAjustesSchema>;

export interface Ajuste {
  id: string;
  contaId: string;
  data: string;
  /** Entrada quando o saldo real era maior que o do Prumo; saída quando era menor. */
  direcao: "entrada" | "saida";
  valor: number;
  justificativa: string;
  anuladaEm: string | null;
  motivoAnulacao: string | null;
}

/** Saldo de uma conta numa data: inicial mais entradas menos saídas até aquele dia. */
export interface SaldoNaData {
  contaId: string;
  data: string;
  saldo: number;
}
