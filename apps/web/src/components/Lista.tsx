import type { ReactNode } from "react";
import estilos from "./Lista.module.css";

interface GrupoProps {
  titulo: string;
  /** Texto à direita do título, ex.: o subtotal do grupo. */
  total?: ReactNode;
  children: ReactNode;
}

/** Bloco de linhas com um título, como "Conta corrente · R$ 5.000,00". */
export function GrupoLista({ titulo, total, children }: GrupoProps) {
  return (
    <section className={estilos.grupo}>
      <header className={estilos.cabecalho}>
        <span>{titulo}</span>
        {total}
      </header>
      {children}
    </section>
  );
}

interface ItemProps {
  sigla: ReactNode;
  titulo: string;
  subtitulo?: ReactNode;
  /** Conteúdo à direita, ex.: o saldo. */
  valor?: ReactNode;
  acoes?: ReactNode;
  inativo?: boolean;
}

export function ItemLista({ sigla, titulo, subtitulo, valor, acoes, inativo }: ItemProps) {
  return (
    <div className={`${estilos.item} ${inativo ? estilos.inativo : ""}`}>
      {sigla}
      <div className={estilos.textos}>
        <span className={estilos.titulo}>{titulo}</span>
        {subtitulo && <span className={estilos.subtitulo}>{subtitulo}</span>}
      </div>
      {valor && <div className={estilos.valor}>{valor}</div>}
      {acoes}
    </div>
  );
}
