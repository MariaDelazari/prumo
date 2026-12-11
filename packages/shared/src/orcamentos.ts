import { centavosSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

/** "2026-12" */
export const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês inválido.");

/**
 * Orçamento de um mês: o limite de gasto de cada categoria principal de despesa.
 * Salvar substitui o mês inteiro; categoria sem limite fica fora do orçamento.
 */
export const orcamentoSchema = z
  .object({
    itens: z
      .array(
        z
          .object({
            categoriaId: z.uuid(),
            limite: centavosSchema.min(1, "O limite precisa ser maior que zero."),
          })
          .strict(),
      )
      .max(200),
  })
  .strict();

export type OrcamentoInput = z.infer<typeof orcamentoSchema>;

export interface ItemOrcamento {
  categoriaId: string;
  limite: number;
}
