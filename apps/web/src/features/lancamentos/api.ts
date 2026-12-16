import type {
  BaixaInput,
  EmprestimoFeito,
  FiltroAjustes,
  FiltroParcelas,
  Lancamento,
  LancamentoEdicaoInput,
  LancamentoInput,
  ParcelaLista,
} from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/http.ts";

const CHAVE = ["lancamentos"];

export function useParcelas(filtro: FiltroParcelas) {
  return useQuery({
    queryKey: [...CHAVE, "parcelas", filtro],
    queryFn: () =>
      api<ParcelaLista[]>(`/lancamentos/parcelas?${new URLSearchParams(filtro).toString()}`),
  });
}

/** O dinheiro que saiu ou entrou no dia de cada empréstimo do período. */
export function useEmprestimosFeitos(filtro: FiltroAjustes) {
  return useQuery({
    queryKey: [...CHAVE, "emprestimos", filtro],
    queryFn: () =>
      api<EmprestimoFeito[]>(`/lancamentos/emprestimos?${new URLSearchParams(filtro).toString()}`),
  });
}

export function useLancamento(id: string | null) {
  return useQuery({
    queryKey: [...CHAVE, id],
    queryFn: () => api<Lancamento>(`/lancamentos/${id}`),
    enabled: !!id,
  });
}

/** Toda mudança em lançamento mexe nas listagens, no saldo das contas e nas faturas. */
function useAtualizarTudo() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      // Compra no cartão também muda as faturas e o limite do cartão.
      [CHAVE, ["contas"], ["faturas"], ["cartoes"]].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

/** `chave` é criada quando o formulário abre: enviar duas vezes não duplica. */
export function useCriarLancamento() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ chave, dados }: { chave: string; dados: LancamentoInput }) =>
      api<Lancamento>("/lancamentos", { method: "POST", corpo: dados, chave }),
    onSuccess: atualizar,
  });
}

export function useEditarLancamento() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: LancamentoEdicaoInput }) =>
      api<Lancamento>(`/lancamentos/${id}`, { method: "PUT", corpo: dados }),
    onSuccess: atualizar,
  });
}

export function useBaixar() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({
      chave,
      parcelaId,
      dados,
    }: {
      chave: string;
      parcelaId: string;
      dados: BaixaInput;
    }) =>
      api<Lancamento>(`/lancamentos/parcelas/${parcelaId}/baixas`, {
        method: "POST",
        corpo: dados,
        chave,
      }),
    onSuccess: atualizar,
  });
}

export function useEstornar() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: ({ chave, baixaId, motivo }: { chave: string; baixaId: string; motivo: string }) =>
      api<Lancamento>(`/lancamentos/baixas/${baixaId}/estornar`, {
        method: "POST",
        corpo: { motivo },
        chave,
      }),
    onSuccess: atualizar,
  });
}

/** Empréstimo que não vai voltar ("perder") ou volta a ser cobrado ("desfazer-perda"). */
export function usePerdaEmprestimo() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: (p: { chave: string; id: string; motivo?: string; versao: number }) =>
      api<Lancamento>(`/lancamentos/${p.id}/${p.motivo ? "perder" : "desfazer-perda"}`, {
        method: "POST",
        corpo: p.motivo ? { motivo: p.motivo, versao: p.versao } : { versao: p.versao },
        chave: p.chave,
      }),
    onSuccess: atualizar,
  });
}

/** Exclui de vez (só o que nunca teve pagamento). */
export function useExcluirLancamento() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/lancamentos/${id}`, { method: "DELETE" }),
    onSuccess: atualizar,
  });
}

export function useCancelarLancamento() {
  const atualizar = useAtualizarTudo();
  return useMutation({
    mutationFn: (p: { chave: string; id: string; motivo: string; versao: number }) =>
      api<Lancamento>(`/lancamentos/${p.id}/cancelar`, {
        method: "POST",
        corpo: { motivo: p.motivo, versao: p.versao },
        chave: p.chave,
      }),
    onSuccess: atualizar,
  });
}
