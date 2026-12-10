import { type NaturezaResultado, type ParcelaLista, somarMeses } from "@prumo/shared";
import { Button, Skeleton } from "antd";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { formatarReais, hoje, nomeMes, periodoDoMes } from "../../lib/formatos.ts";
import { useFaturas } from "../cartoes/api.ts";
import { useParcelas } from "../lancamentos/api.ts";
import estilos from "./dashboard.module.css";

/** Empréstimo que conta como receita (juros que você recebe) ou despesa (juros que paga). */
const EMPRESTIMO_DE: Record<NaturezaResultado, ParcelaLista["natureza"]> = {
  receita: "emprestimo_concedido",
  despesa: "emprestimo_tomado",
};

/**
 * Previsto (parcelas do mês) e quanto disso já foi pago ou recebido. De um empréstimo,
 * só a parte de juros de cada parcela entra; o valor emprestado só volta, não é ganho.
 */
function somar(parcelas: ParcelaLista[], natureza: NaturezaResultado, faturasPagas: Set<string>) {
  let previsto = 0;
  let realizado = 0;
  for (const p of parcelas) {
    if (p.situacao === "cancelada") continue;
    if (p.natureza === natureza) {
      previsto += p.valor;
      // Compra no cartão conta como paga quando a fatura dela está quitada.
      realizado += p.faturaId ? (faturasPagas.has(p.faturaId) ? p.valor : 0) : p.valorPago;
    } else if (p.natureza === EMPRESTIMO_DE[natureza] && p.juros > 0) {
      previsto += p.juros;
      realizado += Math.round((p.valorPago * p.juros) / p.valor);
    }
  }
  return { previsto, realizado };
}

interface LinhaProps {
  rotulo: string;
  acao: string;
  entrada: boolean;
  previsto: number;
  realizado: number;
}

function Linha({ rotulo, acao, entrada, previsto, realizado }: LinhaProps) {
  const parte = previsto > 0 ? Math.min(100, (realizado / previsto) * 100) : 0;
  return (
    <div className={estilos.linhaResumo}>
      <div className={estilos.linhaTopo}>
        <span>{rotulo}</span>
        <strong>{formatarReais(previsto)}</strong>
      </div>
      <div className={estilos.progresso} aria-hidden>
        <span
          className={entrada ? estilos.entrada : estilos.saida}
          style={{ width: `${parte}%` }}
        />
      </div>
      <small>
        {acao} {formatarReais(realizado)}
        {previsto > realizado && ` · falta ${formatarReais(previsto - realizado)}`}
      </small>
    </div>
  );
}

/**
 * Receitas, despesas e resultado do mês pelo vencimento das parcelas.
 * Transferências não entram: só passam dinheiro de uma conta sua para outra.
 */
export function ResumoMes() {
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const { data: parcelas, isPending } = useParcelas(periodoDoMes(mes));
  const { data: faturas } = useFaturas(periodoDoMes(mes));
  const pagas = new Set((faturas ?? []).filter((f) => f.pago >= f.total).map((f) => f.id));
  const receitas = somar(parcelas ?? [], "receita", pagas);
  const despesas = somar(parcelas ?? [], "despesa", pagas);
  const resultado = receitas.previsto - despesas.previsto;
  const trocar = (meses: number) => setMes(somarMeses(`${mes}-01`, meses).slice(0, 7));

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Resumo do mês</h2>
        <div className={estilos.mes}>
          <Button
            type="text"
            size="small"
            icon={<ChevronLeft />}
            aria-label="Mês anterior"
            onClick={() => trocar(-1)}
          />
          <span>{nomeMes(mes)}</span>
          <Button
            type="text"
            size="small"
            icon={<ChevronRight />}
            aria-label="Próximo mês"
            onClick={() => trocar(1)}
          />
        </div>
      </header>

      {isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : (
        <>
          <Linha rotulo="Receitas" acao="Recebido" entrada {...receitas} />
          <Linha rotulo="Despesas" acao="Pago" entrada={false} {...despesas} />
          <div className={estilos.resultado}>
            <span>Resultado previsto</span>
            <strong className={resultado < 0 ? estilos.textoSaida : estilos.textoEntrada}>
              {formatarReais(resultado)}
            </strong>
          </div>
          <Link to={`/lancamentos?mes=${mes}`} className={estilos.verTodos}>
            Ver lançamentos do mês
          </Link>
        </>
      )}
    </section>
  );
}
