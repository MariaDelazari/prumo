import type { Instituicao, InstituicaoInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["instituicoes"];

export function useInstituicoes() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<Instituicao[]>("/instituicoes") });
}

/** Cria (sem id) ou atualiza (com id) uma instituição. */
export function useSalvarInstituicao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: InstituicaoInput }) =>
      id
        ? api<Instituicao>(`/instituicoes/${id}`, { method: "PUT", corpo: dados })
        : api<Instituicao>("/instituicoes", { method: "POST", corpo: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useExcluirInstituicao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/instituicoes/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
