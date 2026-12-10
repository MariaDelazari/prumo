import type { Categoria, CategoriaInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["categorias"];

export function useCategorias() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<Categoria[]>("/categorias") });
}

/** Cria (sem id) ou atualiza (com id) uma categoria. */
export function useSalvarCategoria() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: CategoriaInput }) =>
      id
        ? api<Categoria>(`/categorias/${id}`, { method: "PUT", corpo: dados })
        : api<Categoria>("/categorias", { method: "POST", corpo: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useExcluirCategoria() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/categorias/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
