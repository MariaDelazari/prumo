import { createHash } from "node:crypto";
import { z } from "@prumo/shared";
import type { Request } from "express";
import type { EntityManager } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import { Idempotencia } from "./idempotencia.entity.ts";

export interface Resultado<T> {
  status: number;
  corpo: T;
}

function chaveDa(req: Request): string {
  const chave = z.uuid().safeParse(req.get("Idempotency-Key"));
  if (!chave.success) throw new AppError("Requisição sem identificação. Recarregue a página.", 400);
  return chave.data;
}

/**
 * Executa a operação uma única vez por chave (cabeçalho Idempotency-Key, criado quando o
 * formulário abre). A chave é gravada na MESMA transação da operação:
 * - repetição com o mesmo corpo devolve a resposta original, sem refazer nada;
 * - a mesma chave com outro corpo é recusada;
 * - duas iguais ao mesmo tempo: o índice único faz a segunda esperar a primeira terminar.
 */
export async function umaVez<T>(
  req: Request,
  contexto: Contexto,
  executar: (manager: EntityManager) => Promise<Resultado<T>>,
): Promise<Resultado<T>> {
  const chave = chaveDa(req);
  const rota = `${req.method} ${req.baseUrl}${req.route?.path ?? ""}`.slice(0, 100);
  const hashCorpo = createHash("sha256")
    .update(JSON.stringify(req.body ?? null))
    .digest("hex");

  return dataSource.transaction(async (manager) => {
    const inserida = await manager
      .createQueryBuilder()
      .insert()
      .into(Idempotencia)
      .values({ usuarioId: contexto.usuarioId, chave, rota, hashCorpo })
      .orIgnore()
      .returning("id")
      .execute();

    if (inserida.raw.length === 0) {
      const anterior = await manager.findOneByOrFail(Idempotencia, {
        usuarioId: contexto.usuarioId,
        chave,
      });
      if (anterior.hashCorpo !== hashCorpo || anterior.rota !== rota) {
        throw new AppError(
          "Esta operação já foi enviada com outros dados. Recarregue a página.",
          422,
        );
      }
      return { status: anterior.status ?? 200, corpo: anterior.resposta as T };
    }

    const resultado = await executar(manager);
    await manager.update(
      Idempotencia,
      { usuarioId: contexto.usuarioId, chave },
      { status: resultado.status, resposta: resultado.corpo as object },
    );
    return resultado;
  });
}
