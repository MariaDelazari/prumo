import { centavosSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

/**
 * Meta: uma reserva virtual (ex.: viagem, reserva de emergência). Guardar ou retirar só
 * registra o progresso; o dinheiro continua nas contas, sem transferência.
 */
export const metaSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(80),
    valorAlvo: centavosSchema.min(1, "O valor precisa ser maior que zero."),
    prazo: dataSchema.nullable(),
    ativa: z.boolean(),
  })
  .strict();

export const TIPOS_MOVIMENTO_META = ["aporte", "retirada"] as const;
export type TipoMovimentoMeta = (typeof TIPOS_MOVIMENTO_META)[number];

export const movimentoMetaSchema = z
  .object({
    tipo: z.enum(TIPOS_MOVIMENTO_META),
    valor: centavosSchema.min(1, "O valor precisa ser maior que zero."),
    data: dataSchema,
    observacao: z
      .string()
      .trim()
      .max(200)
      .nullable()
      .transform((t) => t || null),
  })
  .strict();

export type MetaInput = z.infer<typeof metaSchema>;
export type MovimentoMetaInput = z.input<typeof movimentoMetaSchema>;

export interface MovimentoMeta {
  id: string;
  tipo: TipoMovimentoMeta;
  valor: number;
  data: string;
  observacao: string | null;
}

export interface Meta extends MetaInput {
  id: string;
  /** Aportes menos retiradas. */
  guardado: number;
  movimentos: MovimentoMeta[];
}
