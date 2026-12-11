import type { Periodo, RelatorioCategoria, RelatorioMes } from "@prumo/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

/** Sob "lancamentos": qualquer mudança em lançamento recarrega os relatórios. */
export function useRelatorioMensal(periodo: Periodo) {
  return useQuery({
    queryKey: ["lancamentos", "relatorio-mensal", periodo],
    queryFn: () => api<RelatorioMes[]>(`/relatorios/mensal?${new URLSearchParams(periodo)}`),
  });
}

export function useRelatorioCategorias(periodo: Periodo) {
  return useQuery({
    queryKey: ["lancamentos", "relatorio-categorias", periodo],
    queryFn: () =>
      api<RelatorioCategoria[]>(`/relatorios/categorias?${new URLSearchParams(periodo)}`),
  });
}
