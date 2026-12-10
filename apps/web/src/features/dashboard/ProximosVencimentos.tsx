import { faltaNaFatura, type ParcelaLista, pagamentoSai } from "@prumo/shared";
import { Button, Empty, Skeleton } from "antd";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { diasEntre, formatarData, formatarReais, hoje, somarDias } from "../../lib/formatos.ts";
import { useCartoes, useFaturas } from "../cartoes/api.ts";
import { type AlvoFatura, JanelaPagarFatura } from "../cartoes/JanelaPagarFatura.tsx";
import { tituloFatura } from "../cartoes/situacao.tsx";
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

interface Item {
  chave: string;
  descricao: string;
  vencimento: string;
  /** Quanto falta, em centavos. */
  valor: number;
  sai: boolean;
  abrir: string;
  rotuloAcao: string;
  aoPagar: () => void;
}

/** O que está vencido e o que vence nos próximos dias, para pagar ou receber dali mesmo. */
export function ProximosVencimentos() {
  const dia = hoje();
  const navigate = useNavigate();
  const [alvo, setAlvo] = useState<AlvoBaixa | null>(null);
  const [alvoFatura, setAlvoFatura] = useState<AlvoFatura | null>(null);
  const filtro = { ate: somarDias(dia, DIAS), pendentes: "true" } as const;
  const parcelas = useParcelas(filtro);
  const faturas = useFaturas(filtro);
  const { data: cartoes } = useCartoes();

  // Compras no cartão não entram uma a uma: aparecem dentro da fatura.
  const itens: Item[] | undefined =
    parcelas.data && faturas.data
      ? [
          ...parcelas.data
            .filter((p) => !p.cartaoId)
            .map((p) => ({
              chave: p.id,
              descricao: p.descricao,
              vencimento: p.vencimento,
              valor: falta(p),
              sai: pagamentoSai(p.natureza),
              abrir: `/lancamentos/${p.lancamentoId}`,
              rotuloAcao: acaoBaixa(p.natureza),
              aoPagar: () =>
                setAlvo({
                  parcelaId: p.id,
                  natureza: p.natureza,
                  titulo: p.descricao,
                  falta: falta(p),
                }),
            })),
          ...faturas.data.map((f) => {
            const cartao = cartoes?.find((c) => c.id === f.cartaoId);
            const titulo = tituloFatura(cartao?.nome ?? "do cartão", f.competencia);
            return {
              chave: f.id,
              descricao: titulo,
              vencimento: f.vencimento,
              valor: faltaNaFatura(f),
              sai: true,
              abrir: `/lancamentos/faturas/${f.id}`,
              rotuloAcao: "Pagar",
              aoPagar: () =>
                setAlvoFatura({
                  faturaId: f.id,
                  titulo,
                  falta: faltaNaFatura(f),
                  contaId: cartao?.contaId ?? null,
                }),
            };
          }),
        ].sort((a, b) => a.vencimento.localeCompare(b.vencimento))
      : undefined;
  const vencidas = itens?.filter((i) => i.vencimento < dia).length ?? 0;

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

      {!itens ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : !itens.length ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`Nada vencido nem vencendo nos próximos ${DIAS} dias.`}
        />
      ) : (
        <>
          <ul className={estilos.vencimentos}>
            {itens.slice(0, MAXIMO).map((item) => (
              <li key={item.chave}>
                <button type="button" className={estilos.item} onClick={() => navigate(item.abrir)}>
                  <strong>{item.descricao}</strong>
                  <small className={item.vencimento < dia ? estilos.textoSaida : undefined}>
                    {quando(item.vencimento, dia)} · {formatarData(item.vencimento)}
                  </small>
                </button>
                <span className={item.sai ? estilos.textoSaida : estilos.textoEntrada}>
                  {item.sai ? "− " : "+ "}
                  {formatarReais(item.valor)}
                </span>
                <Button size="small" onClick={item.aoPagar}>
                  {item.rotuloAcao}
                </Button>
              </li>
            ))}
          </ul>
          <Link
            to={vencidas > 0 ? "/lancamentos?filtro=vencidos" : "/lancamentos"}
            className={estilos.verTodos}
          >
            {itens.length > MAXIMO
              ? `Ver todos (${itens.length})`
              : vencidas > 0
                ? "Ver vencidos"
                : "Ver lançamentos"}
          </Link>
        </>
      )}
      <JanelaBaixa alvo={alvo} aoFechar={() => setAlvo(null)} />
      <JanelaPagarFatura alvo={alvoFatura} aoFechar={() => setAlvoFatura(null)} />
    </section>
  );
}
