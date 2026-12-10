import type { Recorrencia, RecorrenciaEdicaoInput, RecorrenciaInput } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["recorrencias"];

export function useRecorrencias() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<Recorrencia[]>("/recorrencias") });
}

/** A regra muda os lançamentos que ela gera: as duas listas são recarregadas. */
function useAtualizarTudo() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CHAVE }),
      queryClient.invalidateQueries({ queryKey: ["lancamentos"] }),
    ]);
}

/** `chave` é criada quando o formulário abre: enviar duas vezes não duplica. */
export function useCriarRecorrencia() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ chave, dados }: { chave: string; dados: RecorrenciaInput }) =>
      api<Recorrencia>("/recorrencias", { method: "POST", corpo: dados, chave }),
    onSuccess: atualizar,
  });
}

export function useEditarRecorrencia() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: RecorrenciaEdicaoInput }) =>
      api<Recorrencia>(`/recorrencias/${id}`, { method: "PUT", corpo: dados }),
    onSuccess: atualizar,
  });
}
