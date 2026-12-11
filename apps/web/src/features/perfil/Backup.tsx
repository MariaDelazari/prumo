import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button } from "antd";
import { Download, Upload } from "lucide-react";
import { useRef } from "react";
import { ApiError } from "../../lib/http.ts";
import estilos from "./PerfilPage.module.css";

/** O arquivo do backup vai cru no corpo, como nos anexos. */
async function enviarBackup(arquivo: File): Promise<Record<string, number>> {
  const resposta = await fetch("/api/backup/restaurar", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: arquivo,
  }).catch(() => {
    throw new ApiError(0, "Sem conexão com o servidor. Verifique sua internet.");
  });
  const dados = (await resposta.json().catch(() => null)) as { mensagem?: string } | null;
  if (!resposta.ok) {
    throw new ApiError(resposta.status, dados?.mensagem ?? "Não foi possível restaurar.");
  }
  return dados as Record<string, number>;
}

/** Baixar tudo o que é seu num arquivo e, numa conta vazia, trazer de volta. */
export function Backup() {
  const queryClient = useQueryClient();
  const { message, modal } = App.useApp();
  const seletor = useRef<HTMLInputElement>(null);
  const restaurar = useMutation({
    mutationFn: enviarBackup,
    onSuccess: (contagem) => {
      // Tudo mudou: as telas buscam de novo.
      void queryClient.invalidateQueries();
      message.success(
        `Backup restaurado: ${contagem.contas ?? 0} contas e ${contagem.lancamentos ?? 0} lançamentos.`,
      );
    },
    onError: (erro) => message.error(erro.message),
  });

  function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    modal.confirm({
      title: `Restaurar ${arquivo.name}?`,
      content:
        "Só funciona numa conta vazia (sem contas, lançamentos, pessoas ou metas). As categorias padrão dão lugar às do backup.",
      okText: "Restaurar",
      cancelText: "Cancelar",
      onOk: () => restaurar.mutateAsync(arquivo).catch(() => undefined),
    });
    if (seletor.current) seletor.current.value = "";
  }

  return (
    <div className={estilos.backup}>
      <section>
        <Download aria-hidden />
        <div>
          <strong>Baixar backup</strong>
          <p>
            Um arquivo com tudo o que é seu: contas, categorias, pessoas, lançamentos, faturas e
            metas. Guarde num lugar seguro. Os arquivos anexados (fotos e PDFs) não vão junto.
          </p>
        </div>
        <Button type="primary" onClick={() => (window.location.href = "/api/backup")}>
          Baixar
        </Button>
      </section>
      <section>
        <Upload aria-hidden />
        <div>
          <strong>Restaurar backup</strong>
          <p>
            Traz de volta um backup do Prumo para esta conta. Só numa conta vazia: nada é misturado
            nem duplicado.
          </p>
        </div>
        <Button loading={restaurar.isPending} onClick={() => seletor.current?.click()}>
          Escolher arquivo
        </Button>
        <input
          ref={seletor}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => escolher(e.target.files?.[0])}
        />
      </section>
    </div>
  );
}
