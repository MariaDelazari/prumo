import type { ReactNode } from "react";
import estilos from "./SecaoFormulario.module.css";

interface Props {
  titulo: string;
  descricao?: string;
  children: ReactNode;
}

/** Bloco de um formulário com título e explicação curta, separado do anterior por uma linha. */
export function SecaoFormulario({ titulo, descricao, children }: Props) {
  return (
    <section className={estilos.secao}>
      <header className={estilos.cabecalho}>
        <h2>{titulo}</h2>
        {descricao && <p>{descricao}</p>}
      </header>
      <div>{children}</div>
    </section>
  );
}
