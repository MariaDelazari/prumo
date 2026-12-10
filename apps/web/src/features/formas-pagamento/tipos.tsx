import {
  AppstoreOutlined,
  BarcodeOutlined,
  CreditCardFilled,
  CreditCardOutlined,
  DollarOutlined,
  SwapOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import type { TipoFormaPagamento } from "@prumo/shared";
import type { ReactNode } from "react";
import { type OpcaoCartao, SeletorCartoes } from "../../components/SeletorCartoes.tsx";

export const ICONES_FORMA_PAGAMENTO: Record<TipoFormaPagamento, ReactNode> = {
  dinheiro: <DollarOutlined />,
  pix: <ThunderboltOutlined />,
  debito: <CreditCardOutlined />,
  credito: <CreditCardFilled />,
  boleto: <BarcodeOutlined />,
  transferencia: <SwapOutlined />,
  debito_automatico: <SyncOutlined />,
  outra: <AppstoreOutlined />,
};

/** Uma cor por tipo (claro → escuro), para reconhecer de relance. */
export const CORES_FORMA_PAGAMENTO: Record<TipoFormaPagamento, readonly [string, string]> = {
  dinheiro: ["#4ade80", "#16a34a"],
  pix: ["#2dd4bf", "#0d9488"],
  debito: ["#60a5fa", "#2563eb"],
  credito: ["#a78bfa", "#7c3aed"],
  boleto: ["#94a3b8", "#475569"],
  transferencia: ["#fbbf24", "#d97706"],
  debito_automatico: ["#f472b6", "#db2777"],
  outra: ["#a8a29e", "#57534e"],
};

/** Rótulos curtos, para caber nos cartões. */
const ROTULOS: Record<TipoFormaPagamento, string> = {
  dinheiro: "Dinheiro",
  pix: "PIX",
  debito: "Débito",
  credito: "Crédito",
  boleto: "Boleto",
  transferencia: "Transferência",
  debito_automatico: "Débito automático",
  outra: "Outra",
};

const OPCOES = Object.entries(ROTULOS).map(([valor, rotulo]) => ({
  valor: valor as TipoFormaPagamento,
  rotulo,
  icone: ICONES_FORMA_PAGAMENTO[valor as TipoFormaPagamento],
})) satisfies OpcaoCartao<TipoFormaPagamento>[];

interface Props {
  value?: TipoFormaPagamento;
  onChange?: (tipo: TipoFormaPagamento) => void;
}

export function SeletorTipoFormaPagamento(props: Props) {
  return <SeletorCartoes opcoes={OPCOES} colunas={4} {...props} />;
}
