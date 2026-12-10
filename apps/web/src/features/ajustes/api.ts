import type {
  Ajuste,
  AjusteEdicaoInput,
  AjusteInput,
  FiltroAjustes,
  SaldoNaData,
} from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["ajustes"];

export function useAjustes(filtro: FiltroAjustes) {
  return useQuery({
    queryKey: [...CHAVE, filtro],
    queryFn: () => api<Ajuste[]>(`/ajustes?${new URLSearchParams(filtro).toString()}`),
  });
}

export function useAjuste(id: string | null) {
  return useQuery({
    queryKey: [...CHAVE, id],
    queryFn: () => api<Ajuste>(`/ajustes/${id}`),
    enabled: !!id,
  });
}

/** Saldo do Prumo na data, para mostrar a diferença antes de salvar. Fica sob "contas". */
export function useSaldoEm(contaId: string | undefined, data: string | undefined) {
  return useQuery({
    queryKey: ["contas", contaId, "saldo", data],
    queryFn: () => api<SaldoNaData>(`/contas/${contaId}/saldo?data=${data}`),
    enabled: !!contaId && !!data,
    retry: false,
  });
}

/** Ajuste mexe na lista e no saldo da conta. */
function useAtualizarTudo() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CHAVE }),
      queryClient.invalidateQueries({ queryKey: ["contas"] }),
    ]);
}

/** `chave` é criada quando o formulário abre: enviar duas vezes não duplica. */
export function useCriarAjuste() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ chave, dados }: { chave: string; dados: AjusteInput }) =>
      api<Ajuste>("/ajustes", { method: "POST", corpo: dados, chave }),
    onSuccess: atualizar,
  });
}

export function useEditarAjuste() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AjusteEdicaoInput }) =>
      api<Ajuste>(`/ajustes/${id}`, { method: "PUT", corpo: dados }),
    onSuccess: atualizar,
  });
}

export function useEstornarAjuste() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ chave, id, motivo }: { chave: string; id: string; motivo: string }) =>
      api<Ajuste>(`/ajustes/${id}/estornar`, { method: "POST", corpo: { motivo }, chave }),
    onSuccess: atualizar,
  });
}
