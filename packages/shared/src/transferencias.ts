import { centavosSchema, dataRealizadaSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

const descricao = z
  .string()
  .trim()
  .max(150)
  .nullable()
  .transform((t) => t || null);

/** Dinheiro passando de uma conta sua para outra. Nunca é receita nem despesa. */
export const transferenciaSchema = z
  .object({
    contaOrigemId: z.uuid("Selecione a conta de onde sai."),
    contaDestinoId: z.uuid("Selecione a conta para onde vai."),
    data: dataRealizadaSchema,
    valor: centavosSchema.min(1, "O valor precisa ser maior que zero."),
    descricao,
  })
  .strict()
  .refine((t) => t.contaOrigemId !== t.contaDestinoId, {
    message: "Escolha uma conta diferente da de origem.",
    path: ["contaDestinoId"],
  });

/** Contas, valor e data não mudam: para corrigir, estorne e faça de novo. */
export const transferenciaEdicaoSchema = z.object({ descricao }).strict();

export const filtroTransferenciasSchema = z
  .object({ de: dataSchema.optional(), ate: dataSchema.optional() })
  .strict();

export type TransferenciaInput = z.input<typeof transferenciaSchema>;
export type TransferenciaDados = z.output<typeof transferenciaSchema>;
export type TransferenciaEdicaoInput = z.input<typeof transferenciaEdicaoSchema>;
export type FiltroTransferencias = z.infer<typeof filtroTransferenciasSchema>;

export interface Transferencia {
  id: string;
  contaOrigemId: string;
  contaDestinoId: string;
  data: string;
  valor: number;
  descricao: string | null;
  anuladaEm: string | null;
  motivoAnulacao: string | null;
}
