import type { SituacaoFatura } from "@prumo/shared";
import estilos from "../lancamentos/situacao.module.css";

const NOMES: Record<SituacaoFatura, string> = {
  sem_gastos: "Sem gastos",
  aberta: "Aberta",
  fechada: "Fechada",
  parcial: "Paga em parte",
  paga: "Paga",
  vencida: "Vencida",
  transferida: "Passou para a próxima",
};

/** Reaproveita as cores das parcelas: aberta/fechada como "a pagar", vencida em vermelho. */
const COR: Record<SituacaoFatura, string | undefined> = {
  sem_gastos: estilos.cancelada,
  aberta: estilos.transferencia,
  fechada: estilos.pendente,
  parcial: estilos.parcial,
  paga: estilos.paga,
  vencida: estilos.vencida,
  transferida: estilos.cancelada,
};

export function EtiquetaFatura({ situacao }: { situacao: SituacaoFatura }) {
  return <span className={`${estilos.etiqueta} ${COR[situacao] ?? ""}`}>{NOMES[situacao]}</span>;
}

/** "Fatura Nubank · janeiro". */
export function tituloFatura(nomeCartao: string, competencia: string): string {
  const [ano, mes] = competencia.split("-").map(Number) as [number, number];
  const nomeMes = new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  return `Fatura ${nomeCartao} · ${nomeMes}`;
}
