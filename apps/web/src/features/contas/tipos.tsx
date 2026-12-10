import {
  AppstoreOutlined,
  BankOutlined,
  RiseOutlined,
  SafetyOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import type { TipoConta } from "@prumo/shared";
import type { ReactNode } from "react";
import { type OpcaoCartao, SeletorCartoes } from "../../components/SeletorCartoes.tsx";

export const ICONES_TIPO_CONTA: Record<TipoConta, ReactNode> = {
  corrente: <BankOutlined />,
  poupanca: <SafetyOutlined />,
  investimento: <RiseOutlined />,
  carteira: <WalletOutlined />,
  outra: <AppstoreOutlined />,
};

/** Rótulos curtos, para caber nos cartões. */
const OPCOES: OpcaoCartao<TipoConta>[] = [
  { valor: "corrente", rotulo: "Corrente", icone: ICONES_TIPO_CONTA.corrente },
  { valor: "poupanca", rotulo: "Poupança", icone: ICONES_TIPO_CONTA.poupanca },
  { valor: "investimento", rotulo: "Investimento", icone: ICONES_TIPO_CONTA.investimento },
  { valor: "carteira", rotulo: "Carteira", icone: ICONES_TIPO_CONTA.carteira },
  { valor: "outra", rotulo: "Outra", icone: ICONES_TIPO_CONTA.outra },
];

interface Props {
  value?: TipoConta;
  onChange?: (tipo: TipoConta) => void;
}

export function SeletorTipoConta(props: Props) {
  return <SeletorCartoes opcoes={OPCOES} colunas={5} {...props} />;
}
