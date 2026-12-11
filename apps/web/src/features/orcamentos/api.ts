import type { ItemOrcamento, OrcamentoInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

export function useOrcamento(mes: string) {
  return useQuery({
    queryKey: ["orcamentos", mes],
    queryFn: () => api<ItemOrcamento[]>(`/orcamentos/${mes}`),
  });
}

export function useSalvarOrcamento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ mes, dados }: { mes: string; dados: OrcamentoInput }) =>
      api<ItemOrcamento[]>(`/orcamentos/${mes}`, { method: "PUT", corpo: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orcamentos"] }),
  });
}
