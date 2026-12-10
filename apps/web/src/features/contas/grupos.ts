import { type Conta, NOMES_TIPO_CONTA, TIPOS_CONTA } from "@prumo/shared";

export interface GrupoContas {
  titulo: string;
  contas: Conta[];
}

export const somar = (contas: Conta[]) => contas.reduce((total, c) => total + c.saldoInicial, 0);

/** Contas ativas agrupadas por tipo, na ordem dos tipos; as inativas vão para um grupo no fim. */
export function agrupar(contas: Conta[]): GrupoContas[] {
  const ativas = contas.filter((c) => c.ativa);
  const grupos = TIPOS_CONTA.map((tipo) => ({
    titulo: NOMES_TIPO_CONTA[tipo],
    contas: ativas.filter((c) => c.tipo === tipo),
  }));
  grupos.push({ titulo: "Inativas", contas: contas.filter((c) => !c.ativa) });
  return grupos.filter((g) => g.contas.length > 0);
}
