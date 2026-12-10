import type { CSSProperties, ReactNode } from "react";
import estilos from "./SeletorCartoes.module.css";

export interface OpcaoCartao<T extends string> {
  valor: T;
  rotulo: string;
  icone: ReactNode;
}

interface Props<T extends string> {
  opcoes: readonly OpcaoCartao<T>[];
  /** Cartões por linha no computador; no celular, no máximo 3. */
  colunas: number;
  value?: T;
  onChange?: (valor: T) => void;
}

/** Escolha única em cartões com ícone (value/onChange preenchidos pelo Form.Item). */
export function SeletorCartoes<T extends string>({ opcoes, colunas, value, onChange }: Props<T>) {
  return (
    <div
      className={estilos.seletor}
      style={{ "--colunas": colunas } as CSSProperties}
      role="radiogroup"
    >
      {opcoes.map((opcao) => (
        <button
          key={opcao.valor}
          type="button"
          role="radio"
          aria-checked={value === opcao.valor}
          className={`${estilos.opcao} ${value === opcao.valor ? estilos.marcada : ""}`}
          onClick={() => onChange?.(opcao.valor)}
        >
          <span className={estilos.icone}>{opcao.icone}</span>
          {opcao.rotulo}
        </button>
      ))}
    </div>
  );
}
