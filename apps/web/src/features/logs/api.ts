import type { DetalheLog, FiltroLogs, PaginaLogs } from "@prumo/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

export const LISTA_LOGS = "/configuracoes/logs";

export function useLogs(filtro: FiltroLogs) {
  const consulta = new URLSearchParams(
    Object.entries(filtro).flatMap(([k, v]) => (v ? [[k, String(v)]] : [])),
  );
  return useQuery({
    queryKey: ["logs", filtro],
    queryFn: () => api<PaginaLogs>(`/logs?${consulta}`),
    // Ao trocar de página ou filtro, a tabela antiga fica até a nova chegar.
    placeholderData: keepPreviousData,
  });
}

export function useLog(id: string) {
  return useQuery({ queryKey: ["logs", id], queryFn: () => api<DetalheLog>(`/logs/${id}`) });
}
