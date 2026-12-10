import {
  AppstoreOutlined,
  BankOutlined,
  RiseOutlined,
  SafetyOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { TIPOS_CONTA, type TipoConta } from "@prumo/shared";
import type { ReactNode } from "react";
import estilos from "./tipos.module.css";

export const ICONES_TIPO_CONTA: Record<TipoConta, ReactNode> = {
  corrente: <BankOutlined />,
  poupanca: <SafetyOutlined />,
  investimento: <RiseOutlined />,
  carteira: <WalletOutlined />,
  outra: <AppstoreOutlined />,
};

/** Rótulos curtos, para caber nos cartões do seletor. */
const ROTULOS: Record<TipoConta, string> = {
  corrente: "Corrente",
  poupanca: "Poupança",
  investimento: "Investimento",
  carteira: "Carteira",
  outra: "Outra",
};

interface Props {
  value?: TipoConta;
  onChange?: (tipo: TipoConta) => void;
}

/** Escolha do tipo de conta em cartões com ícone (preenchido pelo Form.Item). */
export function SeletorTipoConta({ value, onChange }: Props) {
  return (
    <div className={estilos.seletor} role="radiogroup">
      {TIPOS_CONTA.map((tipo) => (
        <button
          key={tipo}
          type="button"
          role="radio"
          aria-checked={value === tipo}
          className={`${estilos.opcao} ${value === tipo ? estilos.marcada : ""}`}
          onClick={() => onChange?.(tipo)}
        >
          <span className={estilos.icone}>{ICONES_TIPO_CONTA[tipo]}</span>
          {ROTULOS[tipo]}
        </button>
      ))}
    </div>
  );
}
