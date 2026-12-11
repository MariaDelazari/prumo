import { TAMANHO_MAXIMO_ANEXO, TIPOS_ANEXO } from "@prumo/shared";
import { App, Button, Upload } from "antd";
import { FileText, Image, Paperclip, Trash2 } from "lucide-react";
import estilos from "./Anexos.module.css";
import { useAnexos, useEnviarAnexo, useExcluirAnexo } from "./api.ts";

const tamanho = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Fotos de recibo e PDFs de boleto ligados a um lançamento. */
export function Anexos({ lancamentoId }: { lancamentoId: string }) {
  const { data: anexos } = useAnexos(lancamentoId);
  const enviar = useEnviarAnexo(lancamentoId);
  const excluir = useExcluirAnexo(lancamentoId);
  const { message, modal } = App.useApp();

  return (
    <div className={estilos.anexos}>
      {anexos && anexos.length > 0 && (
        <ul>
          {anexos.map((a) => (
            <li key={a.id}>
              {a.mime === "application/pdf" ? <FileText aria-hidden /> : <Image aria-hidden />}
              <a href={`/api/anexos/${a.id}`} target="_blank" rel="noreferrer">
                {a.nome}
              </a>
              <small>{tamanho(a.tamanho)}</small>
              <Button
                size="small"
                type="text"
                aria-label={`Excluir ${a.nome}`}
                icon={<Trash2 className={estilos.icone} />}
                onClick={() =>
                  modal.confirm({
                    title: `Excluir ${a.nome}?`,
                    okText: "Excluir",
                    okButtonProps: { danger: true },
                    cancelText: "Cancelar",
                    onOk: () =>
                      excluir.mutateAsync(a.id).catch((erro: Error) => message.error(erro.message)),
                  })
                }
              />
            </li>
          ))}
        </ul>
      )}
      <Upload
        accept={TIPOS_ANEXO.join(",")}
        showUploadList={false}
        multiple
        // Envia por conta própria (sem o upload padrão do antd), um arquivo por vez.
        beforeUpload={(arquivo) => {
          if (arquivo.size > TAMANHO_MAXIMO_ANEXO) {
            message.error(`${arquivo.name} passa de 10 MB.`);
            return Upload.LIST_IGNORE;
          }
          enviar.mutate(arquivo, {
            onSuccess: () => message.success(`${arquivo.name} anexado.`),
            onError: (erro) => message.error(erro.message),
          });
          return false;
        }}
      >
        <Button
          icon={<Paperclip className={estilos.icone} aria-hidden />}
          loading={enviar.isPending}
        >
          Anexar foto ou PDF
        </Button>
      </Upload>
    </div>
  );
}
