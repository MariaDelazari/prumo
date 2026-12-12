import { Button } from "antd";
import { FileDown } from "lucide-react";
import { useTema } from "../app/modo-tema.tsx";
import { usePodeAqui } from "../features/auth/permissoes.ts";

/**
 * Gera o PDF pela impressão do navegador ("Salvar como PDF"), sem biblioteca extra.
 * O menu e os botões somem na impressão; no tema escuro, imprime no claro e depois volta.
 */
export function BotaoPdf({ titulo }: { titulo: string }) {
  const { escuro, alternar } = useTema();
  // Baixar o PDF é a ação "exportar" da tela (ex.: Relatórios).
  const podeExportar = usePodeAqui("exportar");

  function imprimir() {
    const tituloAntes = document.title;
    // O título da página vira o nome sugerido do arquivo.
    document.title = `Prumo - ${titulo}`;
    if (escuro) alternar();
    // Espera o tema claro ser pintado antes de abrir a impressão.
    setTimeout(() => {
      window.print();
      document.title = tituloAntes;
      if (escuro) alternar();
    }, 300);
  }

  if (!podeExportar) return null;
  return (
    <Button icon={<FileDown aria-hidden />} onClick={imprimir}>
      Baixar PDF
    </Button>
  );
}
