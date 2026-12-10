import type { Request } from "express";
import { usuarioAtual } from "../../modules/auth/autenticar.ts";

/** Quem está fazendo a operação, para a auditoria e a anti-duplicação. */
export interface Contexto {
  usuarioId: string;
  requestId: string | null;
  ip: string | null;
}

export function contextoDa(req: Request): Contexto {
  return {
    usuarioId: usuarioAtual(req).id,
    requestId: req.id ? String(req.id).slice(0, 64) : null,
    ip: req.ip ? req.ip.slice(0, 64) : null,
  };
}
