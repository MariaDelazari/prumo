import { type NaturezaLancamento, type Parcela, pagamentoSai } from "@prumo/shared";
import estilos from "./situacao.module.css";

/** Na tela, a parcela em aberto com vencimento passado aparece como vencida. */
export type SituacaoTela = Parcela["situacao"] | "vencida";

export function situacaoNaTela(parcela: Parcela, hoje: string): SituacaoTela {
  const emAberto = parcela.situacao === "pendente" || parcela.situacao === "parcial";
  return emAberto && parcela.vencimento < hoje ? "vencida" : parcela.situacao;
}

export const emAberto = (p: Parcela) => p.situacao === "pendente" || p.situacao === "parcial";

const NOMES: Record<SituacaoTela, (natureza: NaturezaLancamento) => string> = {
  pendente: (n) => (pagamentoSai(n) ? "A pagar" : "A receber"),
  parcial: (n) => (pagamentoSai(n) ? "Pago em parte" : "Recebido em parte"),
  paga: (n) => (pagamentoSai(n) ? "Pago" : "Recebido"),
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

/** Transferências e ajustes não são pagos nem recebidos: só feitos ou estornados. */
export function EtiquetaMovimento({ rotulo, estornado }: { rotulo: string; estornado: boolean }) {
  return (
    <span
      className={`${estilos.etiqueta} ${estornado ? estilos.cancelada : estilos.transferencia}`}
    >
      {rotulo}
    </span>
  );
}

/** Verbo do botão de baixa. */
export const acaoBaixa = (natureza: NaturezaLancamento) =>
  pagamentoSai(natureza) ? "Pagar" : "Receber";
