import type { EntityManager } from "typeorm";
import type { Contexto } from "../../shared/http/contexto.ts";
import { Auditoria } from "./auditoria.entity.ts";

interface Registro {
  entidade: string;
  entidadeId: string;
  acao: string;
  antes?: object;
  depois?: object;
}

/** Grava na mesma transação da operação: se ela desfizer, o registro some junto. */
export async function registrar(manager: EntityManager, contexto: Contexto, registro: Registro) {
  await manager.insert(Auditoria, {
    usuarioId: contexto.usuarioId,
    requestId: contexto.requestId,
    ip: contexto.ip,
    entidade: registro.entidade,
    entidadeId: registro.entidadeId,
    acao: registro.acao,
    antes: registro.antes ?? null,
    depois: registro.depois ?? null,
  });
}
