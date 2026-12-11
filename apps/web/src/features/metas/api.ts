import type { Meta, MetaInput, MovimentoMetaInput, UsuarioResumo } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["metas"];

/** `ativo: false` não busca (ex.: no Dashboard de quem não tem acesso às metas). */
export function useMetas({ ativo = true }: { ativo?: boolean } = {}) {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<Meta[]>("/metas"), enabled: ativo });
}

function useAtualizar() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CHAVE });
}

export function useSalvarMeta() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: MetaInput }) =>
      id
        ? api<Meta>(`/metas/${id}`, { method: "PUT", corpo: dados })
        : api<Meta>("/metas", { method: "POST", corpo: dados }),
    onSuccess,
  });
}

export function useExcluirMeta() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/metas/${id}`, { method: "DELETE" }),
    onSuccess,
  });
}

export function useMovimentarMeta() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: MovimentoMetaInput }) =>
      api<Meta>(`/metas/${id}/movimentos`, { method: "POST", corpo: dados }),
    onSuccess,
  });
}

export function useExcluirMovimentoMeta() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: (id: string) => api<Meta>(`/metas/movimentos/${id}`, { method: "DELETE" }),
    onSuccess,
  });
}

/** Com quem dá para compartilhar uma caixinha (só quem é dono dela pergunta). */
export function useUsuariosParaCompartilhar(ativo: boolean) {
  return useQuery({
    queryKey: [...CHAVE, "usuarios"],
    queryFn: () => api<UsuarioResumo[]>("/metas/usuarios"),
    enabled: ativo,
  });
}

export function useCompartilharMeta() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: ({ id, usuarioIds }: { id: string; usuarioIds: string[] }) =>
      api<Meta>(`/metas/${id}/participantes`, { method: "PUT", corpo: { usuarioIds } }),
    onSuccess,
  });
}

/** A meta de quem está na caixinha compartilhada; null remove. */
export function useDefinirMinhaParte() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: ({ id, valorAlvo }: { id: string; valorAlvo: number | null }) =>
      api<Meta>(`/metas/${id}/minha-parte`, { method: "PUT", corpo: { valorAlvo } }),
    onSuccess,
  });
}
