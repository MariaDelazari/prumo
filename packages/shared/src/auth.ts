import { z } from "./zod.ts";

export const SENHA_TAMANHO_MAXIMO = 128;

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.").max(254)),
    senha: z.string().min(1, "Informe a senha.").max(SENHA_TAMANHO_MAXIMO),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export interface UsuarioSessao {
  id: string;
  email: string;
}
