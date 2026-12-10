import type { Pessoa, PessoaInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["pessoas"];

export function usePessoas() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<Pessoa[]>("/pessoas") });
}

/** Cria (sem id) ou atualiza (com id) uma pessoa. */
export function useSalvarPessoa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: PessoaInput }) =>
      id
        ? api<Pessoa>(`/pessoas/${id}`, { method: "PUT", corpo: dados })
        : api<Pessoa>("/pessoas", { method: "POST", corpo: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useExcluirPessoa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/pessoas/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
