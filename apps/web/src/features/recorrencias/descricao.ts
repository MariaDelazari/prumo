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

export const DIAS_SEMANA = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

export const OPCOES_DIA_SEMANA = DIAS_SEMANA.map((nome, i) => ({
  value: i + 1,
  label: nome.charAt(0).toUpperCase() + nome.slice(1),
}));

/** "Todo mês no dia 5", "A cada 2 meses no dia 5", "Toda sexta", "Todo ano em 10 de março". */
export function quandoRepete(
  r: Pick<Recorrencia, "frequencia" | "dia" | "mes"> & { intervalo?: number },
): string {
  const n = r.intervalo ?? 1;
  if (r.frequencia === "semanal") {
    const dia = DIAS_SEMANA[r.dia - 1] ?? "";
    // Sábado e domingo são masculinos: "todo sábado", mas "toda sexta".
    const todo = r.dia >= 6 ? "Todo" : "Toda";
    return n > 1 ? `A cada ${n} semanas, ${dia}` : `${todo} ${dia}`;
  }
  if (r.frequencia === "mensal") {
    return n > 1 ? `A cada ${n} meses no dia ${r.dia}` : `Todo mês no dia ${r.dia}`;
  }
  return `Todo ano em ${r.dia} de ${MESES[(r.mes ?? 1) - 1]}`;
}

/** Ativa, desativada ou encerrada (o fim já passou). */
export function situacaoRecorrencia(r: Pick<Recorrencia, "ativa" | "fim">, hoje: string) {
  if (r.fim && r.fim < hoje) return "Encerrada";
  return r.ativa ? "Ativa" : "Desativada";
}
