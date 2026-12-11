import { dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

export const periodoSchema = z.object({ de: dataSchema, ate: dataSchema }).strict();
export type Periodo = z.infer<typeof periodoSchema>;

/**
 * Receitas e despesas de um mês, pelo vencimento das parcelas (canceladas não contam).
 * De empréstimo, só os juros entram: o valor emprestado só volta, não é ganho nem gasto.
 */
export interface RelatorioMes {
  /** "2026-12" */
  mes: string;
  receitas: number;
  despesas: number;
}

/** Total de despesas de uma categoria principal (as subcategorias somam nela). */
export interface RelatorioCategoria {
  categoriaId: string;
  total: number;
}
