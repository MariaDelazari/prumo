import { App } from "antd";

/** Copia o texto; fora do HTTPS (ex.: acesso pelo IP da rede) o navegador não
 * oferece `navigator.clipboard`, então copia por um campo escondido. */
async function copiarTexto(texto: string): Promise<boolean> {
  if (window.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Permissão negada: tenta o jeito antigo abaixo.
    }
  }
  const campo = document.createElement("textarea");
  campo.value = texto;
  campo.setAttribute("readonly", "");
  campo.style.position = "fixed";
  campo.style.opacity = "0";
  document.body.append(campo);
  campo.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    campo.remove();
  }
}

/** `copiar(texto, aviso?)` com o aviso de sucesso ou de erro. */
export function useCopiar() {
  const { message } = App.useApp();
  return (texto: string, aviso = "Copiado.") =>
    void copiarTexto(texto).then((ok) =>
      ok ? message.success(aviso) : message.error("Não deu para copiar. Selecione e copie à mão."),
    );
}
