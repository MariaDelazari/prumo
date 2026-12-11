import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { usuarioAtual } from "../modules/auth/autenticar.ts";

/**
 * Cada usuário só enxerga os próprios dados. O dono da requisição fica guardado aqui
 * (por requisição, sem passar de função em função) e todo serviço filtra por ele.
 */
const armazenamento = new AsyncLocalStorage<string>();

/** Id do usuário dono dos dados da operação atual. */
export function dono(): string {
  const id = armazenamento.getStore();
  // Erro de programação: uma consulta de dados fora de uma requisição autenticada.
  if (!id) throw new Error("Operação sem usuário dono.");
  return id;
}

/** Roda `fn` como o usuário (tarefas de fundo, como gerar recorrências de cada um). */
export function comoUsuario<T>(usuarioId: string, fn: () => T): T {
  return armazenamento.run(usuarioId, fn);
}

/** Depois de `autenticar`: o resto da requisição roda como o usuário logado. */
export const definirDono: RequestHandler = (req, _res, next) => {
  armazenamento.run(usuarioAtual(req).id, next);
};
