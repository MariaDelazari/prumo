import type { Recorrencia } from "@prumo/shared";

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export const OPCOES_MES = MESES.map((nome, i) => ({
  value: i + 1,
  label: nome.charAt(0).toUpperCase() + nome.slice(1),
}));

/** "Todo mês no dia 5" ou "Todo ano em 10 de março". */
export function quandoRepete(r: Pick<Recorrencia, "frequencia" | "dia" | "mes">): string {
  return r.frequencia === "mensal"
    ? `Todo mês no dia ${r.dia}`
    : `Todo ano em ${r.dia} de ${MESES[(r.mes ?? 1) - 1]}`;
}

/** Ativa, desativada ou encerrada (o fim já passou). */
export function situacaoRecorrencia(r: Pick<Recorrencia, "ativa" | "fim">, hoje: string) {
  if (r.fim && r.fim < hoje) return "Encerrada";
  return r.ativa ? "Ativa" : "Desativada";
}
