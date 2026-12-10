import type {
  Cartao,
  Fatura,
  FaturaDetalhe,
  FiltroFaturas,
  PagamentoFaturaInput,
} from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

export function useCartoes() {
  return useQuery({ queryKey: ["cartoes"], queryFn: () => api<Cartao[]>("/cartoes") });
}

export function useFaturas(filtro: FiltroFaturas) {
  return useQuery({
    queryKey: ["faturas", filtro],
    queryFn: () => api<Fatura[]>(`/faturas?${new URLSearchParams(filtro).toString()}`),
  });
}

export function useFatura(id: string | undefined) {
  return useQuery({
    queryKey: ["faturas", id],
    queryFn: () => api<FaturaDetalhe>(`/faturas/${id}`),
    enabled: !!id,
  });
}

/** Cartões, faturas, contas e lançamentos andam juntos: uma mudança recarrega todos. */
function useAtualizarTudo() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ["cartoes", "faturas", "contas", "lancamentos"].map((chave) =>
        queryClient.invalidateQueries({ queryKey: [chave] }),
      ),
    );
}

/** `chave` é criada quando a janela abre: enviar duas vezes não paga duas vezes. */
export function usePagarFatura() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: (p: { chave: string; faturaId: string; dados: PagamentoFaturaInput }) =>
      api<FaturaDetalhe>(`/faturas/${p.faturaId}/pagamentos`, {
        method: "POST",
        corpo: p.dados,
        chave: p.chave,
      }),
    onSuccess: atualizar,
  });
}

export function useEstornarPagamentoFatura() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: (p: { chave: string; pagamentoId: string; motivo: string }) =>
      api<FaturaDetalhe>(`/faturas/pagamentos/${p.pagamentoId}/estornar`, {
        method: "POST",
        corpo: { motivo: p.motivo },
        chave: p.chave,
      }),
    onSuccess: atualizar,
  });
}
