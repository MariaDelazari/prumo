import type { Conta } from "@prumo/shared";
import { formatarReais } from "../../lib/formatos.ts";
import { agrupar, type GrupoContas, somar } from "../contas/grupos.ts";
import estilos from "./ResumoSaldo.module.css";

/** Cores dos tipos na barra de distribuição, legíveis sobre o verde escuro. */
const CORES = ["#6ee7b7", "#fde68a", "#c4b5fd", "#93c5fd", "#fda4af"];

/** Barra com a fatia de cada tipo de conta no total, e a legenda com os valores. */
function Distribuicao({ grupos }: { grupos: GrupoContas[] }) {
  const itens = grupos.map((g, i) => ({
    titulo: g.titulo,
    total: somar(g.contas),
    cor: CORES[i % CORES.length]!,
  }));
  // Saldos negativos não ocupam espaço na barra; aparecem só na legenda.
  const positivo = itens.reduce((soma, item) => soma + Math.max(item.total, 0), 0);

  return (
    <div className={estilos.distribuicao}>
      {positivo > 0 && (
        <div className={estilos.barra}>
          {itens
            .filter((item) => item.total > 0)
            .map((item) => (
              <span
                key={item.titulo}
                style={{ flexGrow: item.total / positivo, background: item.cor }}
              />
            ))}
        </div>
      )}
      <ul className={estilos.legenda}>
        {itens.map((item) => (
          <li key={item.titulo}>
            <span className={estilos.ponto} style={{ background: item.cor }} />
            <span className={estilos.tipo}>{item.titulo}</span>
            <strong>{formatarReais(item.total)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cartão de destaque com o saldo total das contas ativas e como ele se divide. */
export function ResumoSaldo({ contas }: { contas: Conta[] }) {
  const ativas = contas.filter((c) => c.ativa);
  return (
    <section className={estilos.destaque}>
      <span className={estilos.rotulo}>Saldo total</span>
      <strong className={estilos.total}>{formatarReais(somar(ativas))}</strong>
      <span className={estilos.nota}>
        {ativas.length === 1
          ? "Saldo inicial da única conta ativa"
          : `Soma dos saldos iniciais das ${ativas.length} contas ativas`}
      </span>
      <Distribuicao grupos={agrupar(ativas)} />
    </section>
  );
}
