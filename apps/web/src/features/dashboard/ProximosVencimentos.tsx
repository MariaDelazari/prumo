import { type ParcelaLista, pagamentoSai } from "@prumo/shared";
import { Button, Empty, Skeleton } from "antd";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { diasEntre, formatarData, formatarReais, hoje, somarDias } from "../../lib/formatos.ts";
import { useParcelas } from "../lancamentos/api.ts";
import { type AlvoBaixa, JanelaBaixa } from "../lancamentos/JanelaBaixa.tsx";
import { acaoBaixa } from "../lancamentos/situacao.tsx";
import estilos from "./dashboard.module.css";

const DIAS = 7;
const MAXIMO = 8;

/** "Venceu há 3 dias", "Vence hoje", "Vence amanhã", "Vence em 5 dias". */
function quando(vencimento: string, dia: string): string {
  const dias = diasEntre(dia, vencimento);
  if (dias < -1) return `Venceu há ${-dias} dias`;
  if (dias === -1) return "Venceu ontem";
  if (dias === 0) return "Vence hoje";
  if (dias === 1) return "Vence amanhã";
  return `Vence em ${dias} dias`;
}

const falta = (p: ParcelaLista) => p.valor - p.valorPago;

/** O que está vencido e o que vence nos próximos dias, para pagar ou receber dali mesmo. */
export function ProximosVencimentos() {
  const dia = hoje();
  const navigate = useNavigate();
  const [alvo, setAlvo] = useState<AlvoBaixa | null>(null);
  const { data: parcelas, isPending } = useParcelas({
    ate: somarDias(dia, DIAS),
    pendentes: "true",
  });
  const vencidas = parcelas?.filter((p) => p.vencimento < dia).length ?? 0;

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Próximos vencimentos</h2>
        {vencidas > 0 && (
          <span className={estilos.alerta}>
            {vencidas} {vencidas === 1 ? "vencido" : "vencidos"}
          </span>
        )}
      </header>

      {isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : !parcelas?.length ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`Nada vencido nem vencendo nos próximos ${DIAS} dias.`}
        />
      ) : (
        <>
          <ul className={estilos.vencimentos}>
            {parcelas.slice(0, MAXIMO).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={estilos.item}
                  onClick={() => navigate(`/lancamentos/${p.lancamentoId}`)}
                >
                  <strong>{p.descricao}</strong>
                  <small className={p.vencimento < dia ? estilos.textoSaida : undefined}>
                    {quando(p.vencimento, dia)} · {formatarData(p.vencimento)}
                  </small>
                </button>
                <span
                  className={pagamentoSai(p.natureza) ? estilos.textoSaida : estilos.textoEntrada}
                >
                  {pagamentoSai(p.natureza) ? "− " : "+ "}
                  {formatarReais(falta(p))}
                </span>
                <Button
                  size="small"
                  onClick={() =>
                    setAlvo({
                      parcelaId: p.id,
                      natureza: p.natureza,
                      titulo: p.descricao,
                      falta: falta(p),
                    })
                  }
                >
                  {acaoBaixa(p.natureza)}
                </Button>
              </li>
            ))}
          </ul>
          <Link
            to={vencidas > 0 ? "/lancamentos?filtro=vencidos" : "/lancamentos"}
            className={estilos.verTodos}
          >
            {parcelas.length > MAXIMO
              ? `Ver todos (${parcelas.length})`
              : vencidas > 0
                ? "Ver vencidos"
                : "Ver lançamentos"}
          </Link>
        </>
      )}
      <JanelaBaixa alvo={alvo} aoFechar={() => setAlvo(null)} />
    </section>
  );
}
