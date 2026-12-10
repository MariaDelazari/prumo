import type { FormaPagamento, FormaPagamentoInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["formas-pagamento"];

export function useFormasPagamento() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<FormaPagamento[]>("/formas-pagamento") });
}

/** Cria (sem id) ou atualiza (com id) uma forma de pagamento. */
export function useSalvarFormaPagamento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: FormaPagamentoInput }) =>
      id
        ? api<FormaPagamento>(`/formas-pagamento/${id}`, { method: "PUT", corpo: dados })
        : api<FormaPagamento>("/formas-pagamento", { method: "POST", corpo: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useExcluirFormaPagamento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/formas-pagamento/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
