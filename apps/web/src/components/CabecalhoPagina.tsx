import type { ReactNode } from "react";
import estilos from "./CabecalhoPagina.module.css";

interface Props {
  titulo: string;
  descricao?: string;
  /** Ícone ao lado do título, ex.: a engrenagem das configurações. */
  icone?: ReactNode;
  /** Botões à direita do título. */
  acoes?: ReactNode;
}

/** Topo padrão das páginas internas. */
export function CabecalhoPagina({ titulo, descricao, icone, acoes }: Props) {
  return (
    <header className={estilos.cabecalho}>
      <div className={estilos.textos}>
        {icone && <span className={estilos.icone}>{icone}</span>}
        <div>
          <h1 className={estilos.titulo}>{titulo}</h1>
          {descricao && <p className={estilos.descricao}>{descricao}</p>}
        </div>
      </div>
      {acoes && <div className={estilos.acoes}>{acoes}</div>}
    </header>
  );
}
