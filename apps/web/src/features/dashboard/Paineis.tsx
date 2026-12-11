import { somarMeses } from "@prumo/shared";
import { Button, Empty, Skeleton } from "antd";
import { PiggyBank } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { formatarReais, hoje, periodoDoMes } from "../../lib/formatos.ts";
import { useAcesso } from "../auth/permissoes.ts";
import { useCartoes } from "../cartoes/api.ts";
import { useCategorias } from "../categorias/api.ts";
import { IconeCategoriaVisual } from "../categorias/visual.tsx";
import { useMetas } from "../metas/api.ts";
import { GuardarRapido } from "../metas/GuardarRapido.tsx";
import { useOrcamento } from "../orcamentos/api.ts";
import { useRelatorioCategorias, useRelatorioMensal } from "../relatorios/api.ts";
import estilos from "./dashboard.module.css";

const porcento = (parte: number) => parte.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

/** Onde mais se gastou no mês, com o limite do orçamento quando a categoria tem um. */
export function GastosDoMes() {
  const mes = hoje().slice(0, 7);
  const { data, isPending } = useRelatorioCategorias(periodoDoMes(mes));
  const { data: categorias } = useCategorias();
  const { data: orcamento } = useOrcamento(mes, useAcesso()("planejamento"));
  const maior = Math.max(1, ...(data ?? []).map((c) => c.total));

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Gastos do mês</h2>
      </header>
      {isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : !data?.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma despesa neste mês." />
      ) : (
        <ul className={estilos.barrasLista}>
          {data.slice(0, 5).map((linha) => {
            const categoria = categorias?.find((c) => c.id === linha.categoriaId);
            const limite = orcamento?.find((o) => o.categoriaId === linha.categoriaId)?.limite;
            const passou = limite !== undefined && linha.total > limite;
            return (
              <li key={linha.categoriaId}>
                <IconeCategoriaVisual
                  icone={categoria?.icone ?? null}
                  cor={categoria?.cor ?? null}
                  tamanho={30}
                />
                <div className={estilos.linhaResumo}>
                  <div className={estilos.linhaTopo}>
                    <span>{categoria?.nome ?? "Categoria"}</span>
                    <strong>{formatarReais(linha.total)}</strong>
                  </div>
                  <div className={estilos.progresso} aria-hidden>
                    <span
                      className={passou ? estilos.saida : estilos.entrada}
                      style={{ width: `${(linha.total / maior) * 100}%` }}
                    />
                  </div>
                  {limite !== undefined && (
                    <small className={passou ? estilos.textoSaida : undefined}>
                      {porcento((linha.total / limite) * 100)}% do orçamento de{" "}
                      {formatarReais(limite)}
                    </small>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Link to="/relatorios" className={estilos.verTodos}>
        Ver relatórios
      </Link>
    </section>
  );
}

const MESES = 6;
const mesCurto = (mes: string) =>
  new Date(`${mes}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");

/** Receitas e despesas dos últimos meses, lado a lado, para ver a tendência. */
export function UltimosMeses() {
  const atual = hoje().slice(0, 7);
  const inicio = somarMeses(`${atual}-01`, -(MESES - 1));
  const { data, isPending } = useRelatorioMensal({ de: inicio, ate: periodoDoMes(atual).ate });
  // Mês sem movimento não vem da API; entra zerado para a escala ficar certa.
  const meses = Array.from({ length: MESES }, (_, i) => {
    const mes = somarMeses(inicio, i).slice(0, 7);
    return data?.find((m) => m.mes === mes) ?? { mes, receitas: 0, despesas: 0 };
  });
  const maior = Math.max(1, ...meses.flatMap((m) => [m.receitas, m.despesas]));
  const sobra = meses.reduce((s, m) => s + m.receitas - m.despesas, 0);

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Últimos {MESES} meses</h2>
        <div className={estilos.legendaBarras}>
          <span className={estilos.entrada} /> Receitas
          <span className={estilos.saida} /> Despesas
        </div>
      </header>
      {isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : (
        <>
          <div className={estilos.colunas}>
            {meses.map((m) => (
              <div
                key={m.mes}
                className={estilos.coluna}
                title={`Receitas ${formatarReais(m.receitas)} · Despesas ${formatarReais(m.despesas)}`}
              >
                <div className={estilos.par}>
                  <span
                    className={estilos.entrada}
                    style={{ height: `${(m.receitas / maior) * 100}%` }}
                  />
                  <span
                    className={estilos.saida}
                    style={{ height: `${(m.despesas / maior) * 100}%` }}
                  />
                </div>
                <small className={m.mes === atual ? estilos.mesAtual : undefined}>
                  {mesCurto(m.mes)}
                </small>
              </div>
            ))}
          </div>
          <div className={estilos.resultado}>
            <span>{sobra >= 0 ? "Sobrou no período" : "Faltou no período"}</span>
            <strong className={sobra < 0 ? estilos.textoSaida : estilos.textoEntrada}>
              {formatarReais(sobra)}
            </strong>
          </div>
        </>
      )}
    </section>
  );
}

/** Limite usado de cada cartão ativo. Some quando não há cartão. */
export function CartoesResumo() {
  const { data } = useCartoes();
  const ativos = data?.filter((c) => c.ativa) ?? [];
  if (!ativos.length) return null;

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Cartões</h2>
      </header>
      {ativos.map((c) => {
        const usado = c.limite ? Math.min(100, (c.emAberto / c.limite) * 100) : 0;
        return (
          <div key={c.id} className={estilos.linhaResumo}>
            <div className={estilos.linhaTopo}>
              <span>
                {c.nome}
                {c.final && <small className={estilos.final}> •••• {c.final}</small>}
              </span>
              <strong>{formatarReais(c.emAberto)}</strong>
            </div>
            <div className={estilos.progresso} aria-hidden>
              <span
                className={usado >= 90 ? estilos.saida : estilos.entrada}
                style={{ width: `${usado}%` }}
              />
            </div>
            <small>
              {c.limite === null || c.disponivel === null
                ? "Em aberto, sem limite cadastrado"
                : `${porcento(usado)}% do limite · disponível ${formatarReais(c.disponivel)}`}
            </small>
          </div>
        );
      })}
    </section>
  );
}

/** Progresso das metas ativas. Some quando não há meta. */
export function MetasResumo() {
  const { data } = useMetas();
  const [rapido, setRapido] = useState(false);
  const podeGuardar = useAcesso()("planejamento", "editar");
  const ativas = data?.filter((m) => m.ativa) ?? [];
  if (!ativas.length) return null;

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Metas</h2>
        {podeGuardar && (
          <Button size="small" icon={<PiggyBank aria-hidden />} onClick={() => setRapido(true)}>
            Guardar
          </Button>
        )}
      </header>
      <GuardarRapido aberto={rapido} aoFechar={() => setRapido(false)} />
      {ativas.slice(0, 3).map((m) => {
        const parte = Math.min(100, (m.guardado / m.valorAlvo) * 100);
        return (
          <div key={m.id} className={estilos.linhaResumo}>
            <div className={estilos.linhaTopo}>
              <span>{m.nome}</span>
              <strong>{porcento(parte)}%</strong>
            </div>
            <div className={estilos.progresso} aria-hidden>
              <span className={estilos.entrada} style={{ width: `${parte}%` }} />
            </div>
            <small>
              {formatarReais(m.guardado)} de {formatarReais(m.valorAlvo)}
            </small>
          </div>
        );
      })}
      <Link to="/metas" className={estilos.verTodos}>
        Ver metas
      </Link>
    </section>
  );
}
