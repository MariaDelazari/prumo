import type { ReactNode } from "react";
import estilos from "./CartaoMetrica.module.css";

/**
 * Um número em destaque: rótulo, valor na cor do tom, ícone no canto e um detalhe embaixo.
 * Mesmo visual dos cartões de resumo de Lançamentos, sem ser clicável.
 */
export function CartaoMetrica(props: {
  tom: "entrada" | "saida" | "neutro" | "destaque";
  icone: ReactNode;
  rotulo: string;
  valor: string;
  detalhe?: ReactNode;
}) {
  return (
    <section className={`${estilos.cartao} ${estilos[props.tom]}`}>
      <span className={estilos.icone}>{props.icone}</span>
      <small>{props.rotulo}</small>
      <strong>{props.valor}</strong>
      {props.detalhe && <span className={estilos.detalhe}>{props.detalhe}</span>}
    </section>
  );
}

/** Fileira de cartões: quatro lado a lado, dois no celular. */
export function GradeMetricas({ children }: { children: ReactNode }) {
  return <div className={estilos.grade}>{children}</div>;
}
