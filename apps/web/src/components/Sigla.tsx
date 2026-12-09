import type { ReactNode } from "react";
import estilos from "./Sigla.module.css";

/** Pares de cores (claro → escuro) para o degradê. */
const CORES = [
  ["#34d399", "#059669"],
  ["#818cf8", "#4f46e5"],
  ["#fbbf24", "#d97706"],
  ["#f472b6", "#db2777"],
  ["#38bdf8", "#0284c7"],
  ["#a78bfa", "#7c3aed"],
  ["#fb7185", "#e11d48"],
] as const;

/** Cor fixa por nome, para a mesma instituição sempre ter a mesma cor. */
function coresDe(nome: string): readonly [string, string] {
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

/** Quadrado em degradê com as iniciais (ou um ícone) que identifica instituições e contas. */
export function Sigla({ nome, icone }: Props) {
  const [claro, escuro] = coresDe(nome);
  return (
    <span
      className={estilos.sigla}
      style={{ background: `linear-gradient(135deg, ${claro}, ${escuro})` }}
    >
      {icone ?? iniciais(nome)}
    </span>
  );
}
