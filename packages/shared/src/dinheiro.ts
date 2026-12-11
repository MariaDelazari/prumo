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

/** Hoje (AAAA-MM-DD) no horário de Brasília, qualquer que seja o fuso da máquina. */
export const hojeNoBrasil = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

/**
 * Data de dinheiro que já mexeu na conta (pagamento, transferência, ajuste): não pode ser
 * futura. Conta agendada fica em aberto até ser paga; senão o saldo de hoje já cairia.
 */
export const dataRealizadaSchema = dataSchema.refine(
  (data) => data <= hojeNoBrasil(),
  "A data não pode ser depois de hoje. Para agendar, deixe em aberto.",
);
