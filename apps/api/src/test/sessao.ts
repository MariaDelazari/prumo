import request from "supertest";
import type { Express } from "express";
import { criarUsuario } from "../modules/auth/auth.service.ts";

/**
 * Cria o usuário e faz login. Devolve um cliente que envia o cookie de sessão
 * em toda requisição: `const api = await entrar(app); await api.get("/api/...")`.
 */
export async function entrar(app: Express) {
  const email = "maria@exemplo.com";
  const senha = "Girassol-Azul-Montanha";
  await criarUsuario(email, senha);
  const agente = request.agent(app);
  await agente.post("/api/auth/login").send({ email, senha }).expect(200);
  return agente;
}
