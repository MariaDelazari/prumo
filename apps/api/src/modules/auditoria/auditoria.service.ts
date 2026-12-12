import type { EntityManager, EntityTarget, ObjectLiteral } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { contextoAtual } from "../../shared/dono.ts";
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

/** Como `registrar`, com quem faz a requisição atual (para os cadastros simples). */
export function auditar(registro: Registro, manager: EntityManager = dataSource.manager) {
  return registrar(manager, contextoAtual(), registro);
}

/** O registro como fica no histórico: sem o dono e as datas internas. */
export function instantaneo(registro: object): object {
  const {
    usuarioId: _u,
    criadoEm: _c,
    atualizadoEm: _a,
    // Os cadastros usam o feminino (criadaEm/atualizadaEm).
    criadaEm: _cf,
    atualizadaEm: _af,
    ...resto
  } = registro as Record<string, unknown>;
  return JSON.parse(JSON.stringify(resto)) as object;
}

/** Salva um cadastro e registra junto: criar (sem `antes`) ou editar (com o estado anterior). */
export function salvarAuditado<T extends ObjectLiteral & { id: string }>(
  entidade: string,
  classe: EntityTarget<T>,
  registro: T,
  antes?: object,
): Promise<T> {
  return dataSource.transaction(async (manager) => {
    const salvo = await manager.save(classe, registro);
    await auditar(
      {
        entidade,
        entidadeId: salvo.id,
        acao: antes ? "editar" : "criar",
        antes,
        depois: instantaneo(salvo),
      },
      manager,
    );
    return salvo;
  });
}

/** Exclui um cadastro e registra o que ele era. */
export function excluirAuditado<T extends ObjectLiteral & { id: string }>(
  entidade: string,
  classe: EntityTarget<T>,
  registro: T,
): Promise<void> {
  const { id } = registro;
  const antes = instantaneo(registro);
  return dataSource.transaction(async (manager) => {
    await manager.remove(classe, registro);
    await auditar({ entidade, entidadeId: id, acao: "excluir", antes }, manager);
  });
}
