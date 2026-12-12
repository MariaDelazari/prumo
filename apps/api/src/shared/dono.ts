import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { type Contexto, contextoDa } from "./http/contexto.ts";

/**
 * Cada usuário só enxerga os próprios dados. O dono da requisição fica guardado aqui
 * (por requisição, sem passar de função em função) e todo serviço filtra por ele.
 * Junto vão o id da requisição e o IP, para a auditoria.
 */
const armazenamento = new AsyncLocalStorage<Contexto>();

/** Quem faz a operação atual, de onde e em qual requisição. */
export function contextoAtual(): Contexto {
  const contexto = armazenamento.getStore();
  // Erro de programação: uma consulta de dados fora de uma requisição autenticada.
  if (!contexto) throw new Error("Operação sem usuário dono.");
  return contexto;
}

/** Id do usuário dono dos dados da operação atual. */
export function dono(): string {
  return contextoAtual().usuarioId;
}

/** Roda `fn` como o usuário (tarefas de fundo, como gerar recorrências de cada um). */
export function comoUsuario<T>(usuarioId: string, fn: () => T): T {
  return armazenamento.run({ usuarioId, requestId: null, ip: null }, fn);
}

/** Depois de `autenticar`: o resto da requisição roda como o usuário logado. */
export const definirDono: RequestHandler = (req, _res, next) => {
  armazenamento.run(contextoDa(req), next);
};
