import type { Conta, ContaInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["contas"];

export function useContas() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<Conta[]>("/contas") });
}

/** Cria (sem id) ou atualiza (com id) uma conta. */
export function useSalvarConta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: ContaInput }) =>
      id
        ? api<Conta>(`/contas/${id}`, { method: "PUT", corpo: dados })
        : api<Conta>("/contas", { method: "POST", corpo: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useExcluirConta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/contas/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
