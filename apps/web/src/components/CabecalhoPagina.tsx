import type { ReactNode } from "react";
import estilos from "./CabecalhoPagina.module.css";

interface Props {
  titulo: string;
  descricao?: string;
  /** Botões à direita do título. */
  acoes?: ReactNode;
}

/** Topo padrão de todas as páginas internas. */
export function CabecalhoPagina({ titulo, descricao, acoes }: Props) {
  return (
    <header className={estilos.cabecalho}>
      <div>
        <h1 className={estilos.titulo}>{titulo}</h1>
        {descricao && <p className={estilos.descricao}>{descricao}</p>}
      </div>
      {acoes}
    </header>
  );
}
