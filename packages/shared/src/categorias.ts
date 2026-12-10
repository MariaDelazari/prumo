import { z } from "./zod.ts";

export const TIPOS_CATEGORIA = ["despesa", "receita"] as const;
export type TipoCategoria = (typeof TIPOS_CATEGORIA)[number];

export const NOMES_TIPO_CATEGORIA: Record<TipoCategoria, string> = {
  despesa: "Despesa",
  receita: "Receita",
};

export const categoriaSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(60),
    tipo: z.enum(TIPOS_CATEGORIA, "Selecione o tipo."),
    /** Categoria "mãe"; preenchido, esta é uma subcategoria. Só há dois níveis. */
    paiId: z.uuid("Selecione a categoria.").nullable(),
    ativa: z.boolean(),
  })
  .strict();

export type CategoriaInput = z.infer<typeof categoriaSchema>;

export interface Categoria extends CategoriaInput {
  id: string;
}
