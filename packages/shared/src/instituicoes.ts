import { z } from "./zod.ts";

export const instituicaoSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(100),
    ativa: z.boolean(),
  })
  .strict();

export type InstituicaoInput = z.infer<typeof instituicaoSchema>;

export interface Instituicao extends InstituicaoInput {
  id: string;
}
