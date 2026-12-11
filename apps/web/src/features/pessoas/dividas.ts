import type { ParcelaLista } from "@prumo/shared";

/** Natureza de quem recebe: receitas e empréstimos que fiz são dinheiro que vem para mim. */
const RECEBO = new Set(["receita", "emprestimo_concedido"]);

export const meDeve = (p: ParcelaLista) => RECEBO.has(p.natureza);
export const faltaDa = (p: ParcelaLista) => p.valor - p.valorPago;

export interface DividaPessoa {
  pessoaId: string;
  meDeve: number;
  devo: number;
  /** Parcelas em aberto com a pessoa, por vencimento. */
  parcelas: ParcelaLista[];
}

/** Quanto cada pessoa ainda me deve e quanto eu devo a ela, pelas parcelas em aberto. */
export function dividasPorPessoa(parcelas: ParcelaLista[]): DividaPessoa[] {
  const mapa = new Map<string, DividaPessoa>();
  for (const p of parcelas) {
    if (!p.pessoaId || p.situacao === "cancelada") continue;
    const falta = faltaDa(p);
    if (falta <= 0) continue;
    const atual = mapa.get(p.pessoaId) ?? {
      pessoaId: p.pessoaId,
      meDeve: 0,
      devo: 0,
      parcelas: [],
    };
    if (meDeve(p)) atual.meDeve += falta;
    else atual.devo += falta;
    atual.parcelas.push(p);
    mapa.set(p.pessoaId, atual);
  }
  return [...mapa.values()]
    .map((d) => ({
      ...d,
      parcelas: d.parcelas.sort((a, b) => a.vencimento.localeCompare(b.vencimento)),
    }))
    .sort((a, b) => b.meDeve + b.devo - (a.meDeve + a.devo));
}
