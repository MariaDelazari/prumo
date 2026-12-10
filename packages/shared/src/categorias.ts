import { z } from "./zod.ts";

export const TIPOS_CATEGORIA = ["despesa", "receita"] as const;
export type TipoCategoria = (typeof TIPOS_CATEGORIA)[number];

export const NOMES_TIPO_CATEGORIA: Record<TipoCategoria, string> = {
  despesa: "Despesa",
  receita: "Receita",
};

/** Ícones disponíveis (o desenho de cada um fica no frontend). */
export const ICONES_CATEGORIA = [
  "mercado",
  "refeicao",
  "cafe",
  "casa",
  "energia",
  "agua",
  "carro",
  "combustivel",
  "manutencao",
  "transporte",
  "viagem",
  "saude",
  "academia",
  "educacao",
  "lazer",
  "jogos",
  "assinatura",
  "celular",
  "compras",
  "roupas",
  "presente",
  "pet",
  "bebe",
  "impostos",
  "salario",
  "freelance",
  "vendas",
  "rendimentos",
  "dinheiro",
  "outros",
] as const;
export type IconeCategoria = (typeof ICONES_CATEGORIA)[number];

export const CORES_CATEGORIA = [
  "verde",
  "azul",
  "indigo",
  "roxo",
  "rosa",
  "vermelho",
  "laranja",
  "amarelo",
  "ciano",
  "cinza",
] as const;
export type CorCategoria = (typeof CORES_CATEGORIA)[number];

export const categoriaSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(60),
    tipo: z.enum(TIPOS_CATEGORIA, "Selecione o tipo."),
    /** Categoria "mãe"; preenchido, esta é uma subcategoria. Só há dois níveis. */
    paiId: z.uuid("Selecione a categoria.").nullable(),
    /** Ícone e cor são da categoria principal; as subcategorias usam os da mãe. */
    icone: z.enum(ICONES_CATEGORIA, "Escolha um ícone.").nullable(),
    cor: z.enum(CORES_CATEGORIA, "Escolha uma cor.").nullable(),
    ativa: z.boolean(),
  })
  .strict()
  .superRefine((categoria, ctx) => {
    for (const campo of ["icone", "cor"] as const) {
      if (!categoria.paiId && !categoria[campo]) {
        const message = campo === "icone" ? "Escolha um ícone." : "Escolha uma cor.";
        ctx.addIssue({ code: "custom", path: [campo], message });
      }
      if (categoria.paiId && categoria[campo]) {
        const message = "Subcategorias usam o ícone e a cor da categoria.";
        ctx.addIssue({ code: "custom", path: [campo], message });
      }
    }
  });

export type CategoriaInput = z.infer<typeof categoriaSchema>;

export interface Categoria extends CategoriaInput {
  id: string;
}
