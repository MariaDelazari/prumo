import type { Avatar, Capa } from "./avatar.ts";
import type { Endereco, Permissoes } from "./usuarios.ts";
import { z } from "./zod.ts";

export const SENHA_TAMANHO_MAXIMO = 128;

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.").max(254)),
    senha: z.string().min(1, "Informe a senha.").max(SENHA_TAMANHO_MAXIMO),
    /** Com 2FA ativo: o código de 6 dígitos do aplicativo, ou um código de recuperação. */
    codigo: z.string().trim().max(20).optional(),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export const esqueciSenhaSchema = loginSchema.pick({ email: true }).strict();

export const recuperarSenhaSchema = z
  .object({
    token: z.string().min(20).max(100),
    senha: z.string().min(1, "Informe a nova senha.").max(SENHA_TAMANHO_MAXIMO),
  })
  .strict();

export const codigo2faSchema = z
  .object({ codigo: z.string().trim().min(6, "Informe o código.").max(20) })
  .strict();

export const desativar2faSchema = z
  .object({
    senha: z.string().min(1, "Informe a senha.").max(SENHA_TAMANHO_MAXIMO),
    codigo: z.string().trim().min(6, "Informe o código.").max(20),
  })
  .strict();

/** Situação do 2FA de quem está logado. */
export interface Situacao2fa {
  ativo: boolean;
  codigosRestantes: number;
}

/** Ao iniciar a ativação: a chave para digitar no app e o link que o abre direto. */
export interface Inicio2fa {
  chave: string;
  endereco: string;
}

export interface UsuarioSessao {
  id: string;
  email: string;
  nome: string;
  /** Do grupo do usuário; no Administrador, todas. */
  permissoes: Permissoes;
  administrador: boolean;
  /** Nome do grupo de permissões, para o perfil. */
  grupo: string;
  apelido: string | null;
  telefone: string | null;
  nascimento: string | null;
  endereco: Endereco | null;
  avatar: Avatar | null;
  /** Sem capa escolhida: o degradê esmeralda. */
  capa: Capa | null;
  /** Quando a conta foi criada. */
  membroDesde: string;
}

/** Um aparelho (navegador) com a conta aberta. */
export interface Aparelho {
  id: string;
  /** Ex.: "Chrome no Windows". */
  aparelho: string;
  ip: string | null;
  entrouEm: string;
  ultimoUsoEm: string;
  /** É este aparelho. */
  atual: boolean;
}
