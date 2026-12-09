import { z } from "@prumo/shared";
import type { Request } from "express";
import { AppError } from "../errors.ts";

/** ID da URL. Um valor que nem é UUID não pode existir, então a resposta é 404. */
export function idDaRota(req: Request): string {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw new AppError("Registro não encontrado.", 404);
  return id.data;
}
