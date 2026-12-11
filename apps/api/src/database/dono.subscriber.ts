import { type EntitySubscriberInterface, EventSubscriber, type InsertEvent } from "typeorm";
import { dono } from "../shared/dono.ts";

/**
 * Todo registro novo de uma tabela com `usuario_id` nasce do usuário da requisição.
 * Assim nenhuma inserção esquece o dono (e, sem dono, o banco recusa: a coluna é NOT NULL).
 */
@EventSubscriber()
export class DonoSubscriber implements EntitySubscriberInterface {
  beforeInsert(event: InsertEvent<Record<string, unknown>>) {
    const temDono = event.metadata.columns.some((c) => c.propertyName === "usuarioId");
    if (temDono && event.entity && !event.entity.usuarioId) event.entity.usuarioId = dono();
  }
}
