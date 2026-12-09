import { z } from "./zod.ts";

export const instituicaoSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(100),
    /**
     * Código ISPB do Banco Central (8 dígitos), quando a instituição foi escolhida da
     * lista oficial. Identifica o banco (ex.: para mostrar o logo) e servirá ao Open Finance.
     */
    ispb: z
      .string()
      .regex(/^\d{8}$/, "Código ISPB inválido.")
      .nullable()
      .default(null),
    ativa: z.boolean(),
  })
  .strict();

export type InstituicaoInput = z.infer<typeof instituicaoSchema>;

export interface Instituicao extends InstituicaoInput {
  id: string;
}
