import type { Grupo, GrupoInput, Usuario, UsuarioEdicaoInput, UsuarioInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";
import { CHAVE_SESSAO } from "../auth/api.ts";

const CHAVE = ["usuarios"];
const CHAVE_GRUPOS = ["usuarios", "grupos"];

export function useUsuarios() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<Usuario[]>("/usuarios") });
}

export function useGrupos() {
  return useQuery({ queryKey: CHAVE_GRUPOS, queryFn: () => api<Grupo[]>("/usuarios/grupos") });
}

/** Usuários e grupos mudam juntos (a contagem de cada grupo; as permissões de quem está logado). */
function useAtualizar() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: CHAVE });
    await queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO });
  };
}

/** Cria (sem id) ou atualiza (com id); na edição, senha preenchida redefine a senha. */
export function useSalvarUsuario() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: (
      pedido: { id: string; dados: UsuarioEdicaoInput } | { id?: undefined; dados: UsuarioInput },
    ) =>
      pedido.id
        ? api<Usuario>(`/usuarios/${pedido.id}`, { method: "PUT", corpo: pedido.dados })
        : api<Usuario>("/usuarios", { method: "POST", corpo: pedido.dados }),
    onSuccess,
  });
}

export function useSalvarGrupo() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: GrupoInput }) =>
      id
        ? api<Grupo>(`/usuarios/grupos/${id}`, { method: "PUT", corpo: dados })
        : api<Grupo>("/usuarios/grupos", { method: "POST", corpo: dados }),
    onSuccess,
  });
}

/** Exclui o grupo; quem está nele vai para `moverPara`. */
export function useExcluirGrupo() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: ({ id, moverPara }: { id: string; moverPara?: string }) =>
      api<void>(`/usuarios/grupos/${id}${moverPara ? `?moverPara=${moverPara}` : ""}`, {
        method: "DELETE",
      }),
    onSuccess,
  });
}

export function useExcluirUsuario() {
  const onSuccess = useAtualizar();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/usuarios/${id}`, { method: "DELETE" }),
    onSuccess,
  });
}
