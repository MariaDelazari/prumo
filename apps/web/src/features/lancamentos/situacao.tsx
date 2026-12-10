import type { NaturezaLancamento, Parcela } from "@prumo/shared";
import estilos from "./situacao.module.css";

/** Na tela, a parcela em aberto com vencimento passado aparece como vencida. */
export type SituacaoTela = Parcela["situacao"] | "vencida";

export function situacaoNaTela(parcela: Parcela, hoje: string): SituacaoTela {
  const emAberto = parcela.situacao === "pendente" || parcela.situacao === "parcial";
  return emAberto && parcela.vencimento < hoje ? "vencida" : parcela.situacao;
}

export const emAberto = (p: Parcela) => p.situacao === "pendente" || p.situacao === "parcial";

const NOMES: Record<SituacaoTela, (natureza: NaturezaLancamento) => string> = {
  pendente: (n) => (n === "despesa" ? "A pagar" : "A receber"),
  parcial: (n) => (n === "despesa" ? "Pago em parte" : "Recebido em parte"),
  paga: (n) => (n === "despesa" ? "Pago" : "Recebido"),
  vencida: () => "Vencido",
  cancelada: () => "Cancelado",
};

export function EtiquetaSituacao(props: { situacao: SituacaoTela; natureza: NaturezaLancamento }) {
  return (
    <span className={`${estilos.etiqueta} ${estilos[props.situacao]}`}>
      {NOMES[props.situacao](props.natureza)}
    </span>
  );
}

/** Transferência não é paga nem recebida: só aparece como feita ou estornada. */
export function EtiquetaTransferencia({ estornada }: { estornada: boolean }) {
  return (
    <span
      className={`${estilos.etiqueta} ${estornada ? estilos.cancelada : estilos.transferencia}`}
    >
      {estornada ? "Estornada" : "Transferência"}
    </span>
  );
}

/** Verbo do botão de baixa. */
export const acaoBaixa = (natureza: NaturezaLancamento) =>
  natureza === "despesa" ? "Pagar" : "Receber";
