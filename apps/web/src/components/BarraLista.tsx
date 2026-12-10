import type { ReactNode } from "react";
import estilos from "./BarraLista.module.css";

/** Topo de uma listagem: o que ela guarda e a ação de cadastrar. */
export function BarraLista({ descricao, acao }: { descricao: string; acao: ReactNode }) {
  return (
    <div className={estilos.barra}>
      <p>{descricao}</p>
      {acao}
    </div>
  );
}
