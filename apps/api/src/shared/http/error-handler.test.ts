import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { z } from "@prumo/shared";
import { AppError } from "../errors.ts";
import { errorHandler } from "./error-handler.ts";

function executar(erro: unknown) {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  errorHandler(erro, { id: "req-1" } as unknown as Request, res as unknown as Response, vi.fn());
  return { status: res.status.mock.calls[0]?.[0], corpo: res.json.mock.calls[0]?.[0] };
}

describe("errorHandler", () => {
  it("devolve a mensagem e o status de um AppError", () => {
    expect(executar(new AppError("Conta não encontrada.", 404))).toEqual({
      status: 404,
      corpo: { mensagem: "Conta não encontrada.", requestId: "req-1" },
    });
  });

  it("lista os campos inválidos de um erro de validação", () => {
    const erro = z.object({ valor: z.number() }).safeParse({ valor: "x" }).error;
    const { status, corpo } = executar(erro);
    expect(status).toBe(400);
    expect(corpo.erros[0].campo).toBe("valor");
  });

  it("traduz violação de unicidade do Postgres para 409", () => {
    expect(executar(Object.assign(new Error("duplicate key"), { code: "23505" })).status).toBe(409);
  });

  it("responde 503 quando o banco está fora do ar", () => {
    expect(executar(Object.assign(new Error("connect"), { code: "ECONNREFUSED" })).status).toBe(
      503,
    );
  });

  it("esconde detalhes de erros inesperados", () => {
    const { status, corpo } = executar(new Error("senha do banco: abc123 em /src/x.ts"));
    expect(status).toBe(500);
    expect(corpo).toEqual({
      mensagem: "Ocorreu um erro inesperado. Tente novamente.",
      requestId: "req-1",
    });
  });
});
