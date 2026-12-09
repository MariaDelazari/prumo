import type { UsuarioSessao } from "@prumo/shared";

declare global {
  namespace Express {
    interface Request {
      /** Preenchidos pelo middleware `autenticar`. */
      usuario?: UsuarioSessao;
      sessaoId?: string;
    }
  }
}

export {};
