import type { LoginInput, UsuarioSessao } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "../../lib/http.ts";

export const CHAVE_SESSAO = ["sessao"];

/** Usuário logado, ou null quando não há sessão válida. */
export function useSessao() {
  return useQuery({
    queryKey: CHAVE_SESSAO,
    queryFn: async () => {
      try {
        const { usuario } = await api<{ usuario: UsuarioSessao }>("/auth/sessao");
        return usuario;
      } catch (erro) {
        if (erro instanceof ApiError && erro.status === 401) return null;
        throw erro;
      }
    },
    // Permissões e dados mudam (ex.: o grupo foi editado): a sessão se atualiza ao voltar
    // para a aba e de 5 em 5 minutos, sem precisar recarregar a página.
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    // Com 2FA ativo e sem código, a API responde só { precisaCodigo: true } (ainda sem sessão).
    mutationFn: (dados: LoginInput) =>
      api<{ usuario?: UsuarioSessao; precisaCodigo?: true }>("/auth/login", {
        method: "POST",
        corpo: dados,
      }),
    onSuccess: ({ usuario }) => {
      if (usuario) queryClient.setQueryData(CHAVE_SESSAO, usuario);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    // Mesmo se a requisição falhar, a tela volta para o login e os dados em cache são apagados.
    // A consulta da sessão não é removida (a tela a observa): só passa a valer null.
    onSettled: () => {
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== CHAVE_SESSAO[0] });
      queryClient.setQueryData(CHAVE_SESSAO, null);
    },
  });
}
