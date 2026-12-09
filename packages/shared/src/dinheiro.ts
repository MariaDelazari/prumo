import { z } from "./zod.ts";

/** Limite de ±1 trilhão de reais: folga enorme e bem abaixo do maior inteiro exato do JavaScript. */
const LIMITE_CENTAVOS = 100_000_000_000_000;

/** Valor em centavos inteiros (R$ 12,34 = 1234). Dinheiro nunca trafega como decimal. */
export const centavosSchema = z
  .int("Informe um valor válido.")
  .min(-LIMITE_CENTAVOS, "Valor muito alto.")
  .max(LIMITE_CENTAVOS, "Valor muito alto.");

/** Data de calendário, sem horário nem fuso: "2026-12-09". */
export const dataSchema = z.iso.date("Informe uma data válida.");
