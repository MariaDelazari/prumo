import type {
  FiltroTransferencias,
  Transferencia,
  TransferenciaEdicaoInput,
  TransferenciaInput,
} from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["transferencias"];

export function useTransferencias(filtro: FiltroTransferencias) {
  return useQuery({
    queryKey: [...CHAVE, filtro],
    queryFn: () =>
      api<Transferencia[]>(`/transferencias?${new URLSearchParams(filtro).toString()}`),
  });
}

export function useTransferencia(id: string | null) {
  return useQuery({
    queryKey: [...CHAVE, id],
    queryFn: () => api<Transferencia>(`/transferencias/${id}`),
    enabled: !!id,
  });
}

/** Transferência mexe na lista e no saldo das duas contas. */
function useAtualizarTudo() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CHAVE }),
      queryClient.invalidateQueries({ queryKey: ["contas"] }),
    ]);
}

/** `chave` é criada quando o formulário abre: enviar duas vezes não duplica. */
export function useCriarTransferencia() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ chave, dados }: { chave: string; dados: TransferenciaInput }) =>
      api<Transferencia>("/transferencias", { method: "POST", corpo: dados, chave }),
    onSuccess: atualizar,
  });
}

export function useEditarTransferencia() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: TransferenciaEdicaoInput }) =>
      api<Transferencia>(`/transferencias/${id}`, { method: "PUT", corpo: dados }),
    onSuccess: atualizar,
  });
}

export function useEstornarTransferencia() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ chave, id, motivo }: { chave: string; id: string; motivo: string }) =>
      api<Transferencia>(`/transferencias/${id}/estornar`, {
        method: "POST",
        corpo: { motivo },
        chave,
      }),
    onSuccess: atualizar,
  });
}
