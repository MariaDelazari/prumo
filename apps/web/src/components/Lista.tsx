import { ChevronRight } from "lucide-react";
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
      {/* O título fica fora do cartão: é o nome da seção, não uma linha dela. */}
      <header className={estilos.cabecalho}>
        <h2>{titulo}</h2>
        {total && <span className={estilos.total}>{total}</span>}
      </header>
      <div className={estilos.cartao}>{children}</div>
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
  /** Ação ao tocar/clicar na linha (ex.: editar). */
  aoAbrir?: () => void;
}

export function ItemLista({ sigla, titulo, subtitulo, valor, acoes, inativo, aoAbrir }: ItemProps) {
  return (
    <div
      className={`${estilos.item} ${inativo ? estilos.inativo : ""} ${aoAbrir ? estilos.clicavel : ""}`}
      onClick={aoAbrir}
      onKeyDown={(evento) => evento.key === "Enter" && aoAbrir?.()}
      role={aoAbrir ? "button" : undefined}
      tabIndex={aoAbrir ? 0 : undefined}
    >
      {sigla}
      <div className={estilos.textos}>
        <span className={estilos.titulo}>{titulo}</span>
        {subtitulo && <span className={estilos.subtitulo}>{subtitulo}</span>}
      </div>
      {valor && <div className={estilos.valor}>{valor}</div>}
      {/* Sem ações próprias, a seta indica que a linha abre o cadastro. */}
      {aoAbrir && !acoes && <ChevronRight className={estilos.seta} aria-hidden />}
      {/* O clique nas ações (e no menu delas) não abre a linha. */}
      {acoes && (
        <div className={estilos.acoes} onClick={(evento) => evento.stopPropagation()}>
          {acoes}
        </div>
      )}
    </div>
  );
}
