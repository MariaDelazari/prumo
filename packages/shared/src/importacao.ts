import { centavosSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

/** O que o sistema sugere fazer com uma transação do extrato. */
export type SugestaoExtrato =
  | { tipo: "vincular"; movimentacaoId: string; descricao: string }
  | { tipo: "baixar"; parcelaId: string; descricao: string }
  | null;

/** Uma transação do extrato, na pré-visualização. Valor negativo: saída. */
export interface TransacaoExtrato {
  idExterno: string;
  data: string;
  valor: number;
  descricao: string;
  /** Já entrou nesta conta numa importação anterior. */
  jaImportada: boolean;
  sugestao: SugestaoExtrato;
  /** Categoria que uma regra sugere para criar o lançamento (ou null). */
  categoriaSugerida: string | null;
}

/** Minúsculas e sem acentos: "Uber*Trip" e "uber" casam. */
export const normalizarTexto = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** "Se a descrição contém X, a categoria é Y." */
export const regraImportacaoSchema = z
  .object({
    texto: z
      .string()
      .trim()
      .min(2, "Escreva ao menos 2 letras.")
      .max(60)
      .transform(normalizarTexto),
    categoriaId: z.uuid("Selecione a categoria."),
  })
  .strict();
export type RegraImportacaoInput = z.input<typeof regraImportacaoSchema>;

export interface RegraImportacao {
  id: string;
  texto: string;
  categoriaId: string;
}

export const ACOES_EXTRATO = ["criar", "vincular", "baixar", "ignorar"] as const;

export const confirmarImportacaoSchema = z
  .object({
    contaId: z.uuid(),
    itens: z
      .array(
        z
          .object({
            idExterno: z.string().min(1).max(255),
            data: dataSchema,
            valor: centavosSchema.refine((v) => v !== 0),
            descricao: z.string().trim().min(1).max(150),
            acao: z.enum(ACOES_EXTRATO),
            categoriaId: z.uuid().nullable().default(null),
            movimentacaoId: z.uuid().nullable().default(null),
            parcelaId: z.uuid().nullable().default(null),
          })
          .strict(),
      )
      .min(1)
      .max(1000),
  })
  .strict();

export type ConfirmarImportacaoInput = z.input<typeof confirmarImportacaoSchema>;

export interface ResultadoImportacao {
  criados: number;
  vinculados: number;
  baixados: number;
  ignorados: number;
}
