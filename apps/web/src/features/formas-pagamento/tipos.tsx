import type { TipoFormaPagamento } from "@prumo/shared";
import {
  ArrowLeftRight,
  Banknote,
  Barcode,
  CalendarSync,
  CreditCard,
  Ellipsis,
  QrCode,
  WalletCards,
} from "lucide-react";
import type { ReactNode } from "react";
import { type OpcaoCartao, SeletorCartoes } from "../../components/SeletorCartoes.tsx";

export const ICONES_FORMA_PAGAMENTO: Record<TipoFormaPagamento, ReactNode> = {
  dinheiro: <Banknote />,
  pix: <QrCode />,
  debito: <CreditCard />,
  credito: <WalletCards />,
  boleto: <Barcode />,
  transferencia: <ArrowLeftRight />,
  debito_automatico: <CalendarSync />,
  outra: <Ellipsis />,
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
