import type { ReactNode } from "react";
import estilos from "./SecaoFormulario.module.css";

interface Props {
  /** Sem título, a seção é só um bloco separado por uma linha. */
  titulo?: string;
  descricao?: string;
  /** Título em cima e campos na largura toda, mesmo em telas largas. */
  empilhada?: boolean;
  children: ReactNode;
}

/** Bloco de um formulário com título e explicação curta, separado do anterior por uma linha. */
export function SecaoFormulario({ titulo, descricao, empilhada, children }: Props) {
  return (
    <section className={`${estilos.secao} ${empilhada || !titulo ? estilos.empilhada : ""}`}>
      {titulo && (
        <header className={estilos.cabecalho}>
          <h2>{titulo}</h2>
          {descricao && <p>{descricao}</p>}
        </header>
      )}
      <div>{children}</div>
    </section>
  );
}
