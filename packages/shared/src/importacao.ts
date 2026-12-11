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
