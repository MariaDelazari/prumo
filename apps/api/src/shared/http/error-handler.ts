import { type RespostaErro, z } from "@prumo/shared";
import type { ErrorRequestHandler, Request, RequestHandler } from "express";
import { QueryFailedError } from "typeorm";
import { AppError } from "../errors.ts";
import { logger } from "../logger.ts";

// Erros que o body-parser do Express lança ao ler o corpo da requisição.
const ERROS_DE_CORPO: Record<string, { status: number; mensagem: string }> = {
  "entity.parse.failed": { status: 400, mensagem: "O corpo da requisição não é um JSON válido." },
  "entity.too.large": {
    status: 413,
    mensagem: "O corpo da requisição excede o tamanho permitido.",
  },
};

// Erros do Postgres que indicam violação de regra, e não falha interna.
const ERROS_DO_BANCO: Record<string, { status: number; mensagem: string }> = {
  "23505": { status: 409, mensagem: "Já existe um registro com estes dados." },
  "23503": {
    status: 409,
    mensagem: "O registro está vinculado a outros dados e não pode ser alterado assim.",
  },
  // Exclusão barrada por uma chave estrangeira com ON DELETE RESTRICT.
  "23001": {
    status: 409,
    mensagem: "Este registro está em uso e não pode ser excluído. Desative-o em vez disso.",
  },
  "23514": { status: 422, mensagem: "Os dados violam uma regra de integridade." },
};

// Falhas de conexão com o banco: o serviço está temporariamente indisponível.
const CODIGOS_INDISPONIVEL = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "57P01",
  "57P03",
  "53300",
]);

function requestId(req: Request): string | undefined {
  return req.id ? String(req.id) : undefined;
}

function codigoDoErro(err: unknown): string | undefined {
  if (err instanceof QueryFailedError) {
    return (err.driverError as { code?: string } | undefined)?.code;
  }
  return (err as { code?: string } | undefined)?.code;
}

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const id = requestId(req);
  const responder = (status: number, corpo: RespostaErro) =>
    res.status(status).json({ ...corpo, requestId: id });

  const tipoCorpo = (err as { type?: string } | undefined)?.type;
  if (tipoCorpo && ERROS_DE_CORPO[tipoCorpo]) {
    const { status, mensagem } = ERROS_DE_CORPO[tipoCorpo];
    return responder(status, { mensagem });
  }

  if (err instanceof z.ZodError) {
    return responder(400, {
      mensagem: "Verifique os dados informados.",
      erros: err.issues.map((issue) => ({ campo: issue.path.join("."), mensagem: issue.message })),
    });
  }

  if (err instanceof AppError) {
    return responder(err.status, { mensagem: err.message });
  }

  const codigo = codigoDoErro(err);
  if (codigo && ERROS_DO_BANCO[codigo]) {
    // Excluir algo ainda usado (ex.: conta com lançamentos): a saída é desativar.
    const emUso = codigo === "23503" && req.method === "DELETE" ? "23001" : codigo;
    const { status, mensagem } = ERROS_DO_BANCO[emUso] ?? ERROS_DO_BANCO[codigo];
    logger.warn({ err, requestId: id }, "Violação de restrição do banco");
    return responder(status, { mensagem });
  }

  if (codigo && CODIGOS_INDISPONIVEL.has(codigo)) {
    logger.error({ err, requestId: id }, "Banco de dados indisponível");
    return responder(503, {
      mensagem: "Serviço temporariamente indisponível. Tente novamente em instantes.",
    });
  }

  logger.error({ err, requestId: id }, "Erro interno não tratado");
  return responder(500, { mensagem: "Ocorreu um erro inesperado. Tente novamente." });
};

export const rotaNaoEncontrada: RequestHandler = (req, res) => {
  res.status(404).json({ mensagem: "Recurso não encontrado.", requestId: requestId(req) });
};
