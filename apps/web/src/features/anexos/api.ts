import type { Anexo } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../lib/http.ts";

export function useAnexos(lancamentoId: string) {
  return useQuery({
    queryKey: ["anexos", lancamentoId],
    queryFn: () => api<Anexo[]>(`/lancamentos/${lancamentoId}/anexos`),
  });
}

/** O arquivo vai cru no corpo; o nome, num cabeçalho (o servidor confere o tipo pelo conteúdo). */
async function enviarArquivo(lancamentoId: string, arquivo: File): Promise<Anexo> {
  const resposta = await fetch(`/api/lancamentos/${lancamentoId}/anexos`, {
    method: "POST",
    headers: {
      "Content-Type": arquivo.type || "application/octet-stream",
      "X-Nome-Arquivo": encodeURIComponent(arquivo.name),
    },
    body: arquivo,
  }).catch(() => {
    throw new ApiError(0, "Sem conexão com o servidor. Verifique sua internet.");
  });
  const dados = (await resposta.json().catch(() => null)) as { mensagem?: string } | null;
  if (!resposta.ok) {
    throw new ApiError(resposta.status, dados?.mensagem ?? "Não foi possível enviar o arquivo.");
  }
  return dados as Anexo;
}

export function useEnviarAnexo(lancamentoId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (arquivo: File) => enviarArquivo(lancamentoId, arquivo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["anexos", lancamentoId] }),
  });
}

export function useExcluirAnexo(lancamentoId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/anexos/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["anexos", lancamentoId] }),
  });
}
