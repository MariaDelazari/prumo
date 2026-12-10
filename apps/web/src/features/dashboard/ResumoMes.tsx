import { type NaturezaLancamento, type ParcelaLista, somarMeses } from "@prumo/shared";
import { Button, Skeleton } from "antd";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { formatarReais, hoje, nomeMes, periodoDoMes } from "../../lib/formatos.ts";
import { useParcelas } from "../lancamentos/api.ts";
import estilos from "./dashboard.module.css";

/** Previsto (parcelas do mês) e quanto disso já foi pago ou recebido. */
function somar(parcelas: ParcelaLista[], natureza: NaturezaLancamento) {
  const doTipo = parcelas.filter((p) => p.natureza === natureza && p.situacao !== "cancelada");
  return {
    previsto: doTipo.reduce((soma, p) => soma + p.valor, 0),
    realizado: doTipo.reduce((soma, p) => soma + p.valorPago, 0),
  };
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
  const receitas = somar(parcelas ?? [], "receita");
  const despesas = somar(parcelas ?? [], "despesa");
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
