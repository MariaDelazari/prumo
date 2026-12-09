import type { ReactNode } from "react";
import estilos from "./Sigla.module.css";

const CORES = ["#10b981", "#6366f1", "#f59e0b", "#ec4899", "#0ea5e9", "#8b5cf6", "#f43f5e"];

/** Cor fixa por nome, para a mesma instituição sempre ter a mesma cor. */
function corDe(nome: string): string {
  let soma = 0;
  for (const letra of nome) soma += letra.charCodeAt(0);
  return CORES[soma % CORES.length]!;
}

function iniciais(nome: string): string {
  const palavras = nome.trim().split(/\s+/);
  const letras = palavras.length > 1 ? palavras[0]![0]! + palavras[1]![0]! : nome.slice(0, 2);
  return letras.toUpperCase();
}

interface Props {
  /** Define a cor e, sem `icone`, as iniciais exibidas. */
  nome: string;
  icone?: ReactNode;
}

/** Quadrado colorido com as iniciais (ou um ícone) que identifica instituições e contas. */
export function Sigla({ nome, icone }: Props) {
  return (
    <span className={estilos.sigla} style={{ background: corDe(nome) }}>
      {icone ?? iniciais(nome)}
    </span>
  );
}
