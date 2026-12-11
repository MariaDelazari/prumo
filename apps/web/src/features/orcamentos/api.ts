import type { ItemOrcamento, OrcamentoInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

/** `ativo: false` não busca (ex.: no Dashboard de quem não tem acesso ao planejamento). */
export function useOrcamento(mes: string, ativo = true) {
  return useQuery({
    queryKey: ["orcamentos", mes],
    queryFn: () => api<ItemOrcamento[]>(`/orcamentos/${mes}`),
    enabled: ativo,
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
