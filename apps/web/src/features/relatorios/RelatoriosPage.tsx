import {
  faltaNaFatura,
  limiteDeGeracao,
  ocorrencias,
  pagamentoSai,
  somarMeses,
} from "@prumo/shared";
import { Button, Dropdown, Empty, Segmented, Skeleton } from "antd";
import { ChartColumn, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useSearchParams } from "react-router";
import { BotaoPdf } from "../../components/BotaoPdf.tsx";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { formatarData, formatarReais, hoje, nomeMes, periodoDoMes } from "../../lib/formatos.ts";
import { useFaturas } from "../cartoes/api.ts";
import { useCategorias } from "../categorias/api.ts";
import { useContas } from "../contas/api.ts";
import { somar } from "../contas/grupos.ts";
import { useParcelas } from "../lancamentos/api.ts";
import { useRecorrencias } from "../recorrencias/api.ts";
import { IconeCategoriaVisual } from "../categorias/visual.tsx";
import { useRelatorioCategorias, useRelatorioMensal } from "./api.ts";
import { RelatorioLancamentos } from "./RelatorioLancamentos.tsx";
import { RelatorioPessoas } from "./RelatorioPessoas.tsx";
import estilos from "./RelatoriosPage.module.css";
import { useAcesso } from "../auth/permissoes.ts";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** ‹ rótulo › para trocar o período. */
function Navegador(props: { rotulo: string; aoVoltar: () => void; aoAvancar: () => void }) {
  return (
    <div className={estilos.navegador}>
      <Button
        type="text"
        size="small"
        icon={<ChevronLeft />}
        aria-label="Anterior"
        onClick={props.aoVoltar}
      />
      <span>{props.rotulo}</span>
      <Button
        type="text"
        size="small"
        icon={<ChevronRight />}
        aria-label="Próximo"
        onClick={props.aoAvancar}
      />
    </div>
  );
}

function Cartao(props: { titulo: string; acoes?: ReactNode; children: ReactNode }) {
  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>{props.titulo}</h2>
        {props.acoes}
      </header>
      {props.children}
    </section>
  );
}

/** Receitas e despesas de cada mês do ano, com o resultado. */
function MesAMes({ ano }: { ano: number }) {
  const { data, isPending } = useRelatorioMensal({ de: `${ano}-01-01`, ate: `${ano}-12-31` });
  const meses = MESES.map((nome, i) => {
    const mes = `${ano}-${String(i + 1).padStart(2, "0")}`;
    const linha = data?.find((d) => d.mes === mes);
    return { nome, receitas: linha?.receitas ?? 0, despesas: linha?.despesas ?? 0 };
  });
  const maior = Math.max(1, ...meses.flatMap((m) => [m.receitas, m.despesas]));
  const receitas = meses.reduce((s, m) => s + m.receitas, 0);
  const despesas = meses.reduce((s, m) => s + m.despesas, 0);

  if (isPending) return <Skeleton active />;
  return (
    <>
      <dl className={estilos.totais}>
        <div>
          <dt>Receitas</dt>
          <dd className={estilos.entrada}>{formatarReais(receitas)}</dd>
        </div>
        <div>
          <dt>Despesas</dt>
          <dd className={estilos.saida}>{formatarReais(despesas)}</dd>
        </div>
        <div>
          <dt>Resultado</dt>
          <dd className={receitas - despesas < 0 ? estilos.saida : estilos.entrada}>
            {formatarReais(receitas - despesas)}
          </dd>
        </div>
      </dl>
      <ul className={estilos.meses}>
        {meses.map((m) => (
          <li key={m.nome}>
            <span className={estilos.nomeMes}>{m.nome}</span>
            <div className={estilos.barras}>
              <span
                className={estilos.barraEntrada}
                style={{ width: `${(m.receitas / maior) * 100}%` }}
              />
              <span
                className={estilos.barraSaida}
                style={{ width: `${(m.despesas / maior) * 100}%` }}
              />
            </div>
            <span className={m.receitas - m.despesas < 0 ? estilos.saida : estilos.entrada}>
              {m.receitas || m.despesas ? formatarReais(m.receitas - m.despesas) : ""}
            </span>
          </li>
        ))}
      </ul>
      <p className={estilos.legenda}>
        <span className={estilos.pontoEntrada} /> Receitas <span className={estilos.pontoSaida} />{" "}
        Despesas · pelo vencimento das parcelas; à direita, o resultado do mês.
      </p>
    </>
  );
}

/** Despesas por categoria principal no mês ou no ano. */
function PorCategoria({ ano }: { ano: number }) {
  const [escopo, setEscopo] = useState<"mes" | "ano">("mes");
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const periodo =
    escopo === "ano" ? { de: `${ano}-01-01`, ate: `${ano}-12-31` } : periodoDoMes(mes);
  const { data, isPending } = useRelatorioCategorias(periodo);
  const { data: categorias } = useCategorias();
  const total = data?.reduce((s, c) => s + c.total, 0) ?? 0;
  const trocar = (n: number) => setMes(somarMeses(`${mes}-01`, n).slice(0, 7));

  return (
    <Cartao
      titulo="Gastos por categoria"
      acoes={
        <div className={estilos.acoes}>
          <Segmented
            size="small"
            value={escopo}
            onChange={(v) => setEscopo(v as "mes" | "ano")}
            options={[
              { value: "mes", label: "Mês" },
              { value: "ano", label: `Ano ${ano}` },
            ]}
          />
          {escopo === "mes" && (
            <Navegador
              rotulo={nomeMes(mes)}
              aoVoltar={() => trocar(-1)}
              aoAvancar={() => trocar(1)}
            />
          )}
        </div>
      }
    >
      {isPending ? (
        <Skeleton active />
      ) : !data?.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma despesa no período." />
      ) : (
        <ul className={estilos.categorias}>
          {data.map((linha) => {
            const categoria = categorias?.find((c) => c.id === linha.categoriaId);
            const parte = (linha.total / total) * 100;
            return (
              <li key={linha.categoriaId}>
                <IconeCategoriaVisual
                  icone={categoria?.icone ?? null}
                  cor={categoria?.cor ?? null}
                  tamanho={32}
                />
                <div className={estilos.categoria}>
                  <div className={estilos.linhaCategoria}>
                    <strong>{categoria?.nome ?? "Categoria"}</strong>
                    <span>
                      {formatarReais(linha.total)}{" "}
                      <small>{parte.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%</small>
                    </span>
                  </div>
                  <div className={estilos.trilho}>
                    <span style={{ width: `${parte}%` }} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Cartao>
  );
}

const MESES_PREVISAO = 6;

/**
 * O que ainda vai sair e entrar nos próximos meses: parcelas em aberto (sem as compras no
 * cartão, que vêm dentro das faturas) e o que falta pagar das faturas.
 */
function Previsao() {
  const inicio = `${hoje().slice(0, 7)}-01`;
  const fim = periodoDoMes(somarMeses(inicio, MESES_PREVISAO - 1).slice(0, 7)).ate;
  // Sem data inicial: o que venceu antes e segue em aberto entra no mês atual.
  const filtro = { ate: fim, pendentes: "true" } as const;
  const { data: parcelas } = useParcelas(filtro);
  const { data: faturas } = useFaturas(filtro);
  const { data: contas } = useContas();
  const { data: recorrencias } = useRecorrencias();
  // Recorrências só viram lançamento até o mês atual + 2; depois disso, entram pela regra.
  const gerado = limiteDeGeracao(hoje());
  const futuras = (recorrencias ?? [])
    .filter((r) => r.ativa)
    .flatMap((r) =>
      ocorrencias(r, fim)
        .filter((data) => data > gerado)
        .map((data) => ({ data, valor: r.valor, sai: pagamentoSai(r.natureza) })),
    );
  const doMes = (vencimento: string, mes: string, primeiro: boolean) =>
    vencimento.startsWith(mes) || (primeiro && vencimento < inicio);

  const movimentos = Array.from({ length: MESES_PREVISAO }, (_, i) => {
    const mes = somarMeses(inicio, i).slice(0, 7);
    const abertas = (parcelas ?? []).filter(
      (p) => !p.cartaoId && doMes(p.vencimento, mes, i === 0),
    );
    const falta = (p: { valor: number; valorPago: number }) => p.valor - p.valorPago;
    const pagar =
      abertas.filter((p) => pagamentoSai(p.natureza)).reduce((s, p) => s + falta(p), 0) +
      (faturas ?? [])
        .filter((f) => doMes(f.vencimento, mes, i === 0))
        .reduce((s, f) => s + faltaNaFatura(f), 0);
    const daRegra = futuras.filter((o) => o.data.startsWith(mes));
    const somaRegra = (sai: boolean) =>
      daRegra.filter((o) => o.sai === sai).reduce((s, o) => s + o.valor, 0);
    const receber =
      abertas.filter((p) => !pagamentoSai(p.natureza)).reduce((s, p) => s + falta(p), 0) +
      somaRegra(false);
    return { mes, pagar: pagar + somaRegra(true), receber };
  });
  // Saldo no fim de cada mês: o de hoje mais o resultado acumulado até ele.
  const saldoHoje = somar((contas ?? []).filter((c) => c.ativa));
  const meses = movimentos.map((m, i) => ({
    ...m,
    saldo: saldoHoje + movimentos.slice(0, i + 1).reduce((s, x) => s + x.receber - x.pagar, 0),
  }));

  return (
    <Cartao titulo={`Próximos ${MESES_PREVISAO} meses`}>
      {!parcelas || !faturas || !contas || !recorrencias ? (
        <Skeleton active />
      ) : (
        <table className={estilos.previsao}>
          <thead>
            <tr>
              <th>Mês</th>
              <th>A receber</th>
              <th>A pagar</th>
              <th>Saldo no fim</th>
            </tr>
          </thead>
          <tbody>
            {meses.map((m) => (
              <tr key={m.mes}>
                <td>{nomeMes(m.mes)}</td>
                <td className={estilos.entrada}>{formatarReais(m.receber)}</td>
                <td className={estilos.saida}>{formatarReais(m.pagar)}</td>
                <td className={m.saldo < 0 ? estilos.saida : undefined}>
                  <strong>{formatarReais(m.saldo)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className={estilos.legenda}>
        Saldo das contas hoje, mais o que falta receber, menos o que falta pagar (contas, parcelas,
        faturas e contas recorrentes). O que já venceu entra no mês atual.
      </p>
    </Cartao>
  );
}

type Aba = "geral" | "pessoas" | "lancamentos";
const ABAS: { value: Aba; label: string }[] = [
  { value: "geral", label: "Visão geral" },
  { value: "pessoas", label: "Quem deve" },
  { value: "lancamentos", label: "Lançamentos" },
];

export function RelatoriosPage() {
  const [parametros, setParametros] = useSearchParams();
  const aba: Aba = ABAS.some((a) => a.value === parametros.get("aba"))
    ? (parametros.get("aba") as Aba)
    : "geral";

  return (
    <>
      <CabecalhoPagina
        icone={<ChartColumn />}
        titulo="Relatórios"
        descricao="Para onde vai o seu dinheiro, como fecha cada mês e quem deve a quem."
      />
      <Segmented<Aba>
        className={estilos.abas}
        value={aba}
        onChange={(v) => setParametros(v === "geral" ? {} : { aba: v }, { replace: true })}
        options={ABAS}
      />
      {aba === "geral" && <VisaoGeral />}
      {aba === "pessoas" && <RelatorioPessoas />}
      {aba === "lancamentos" && <RelatorioLancamentos />}
    </>
  );
}

function VisaoGeral() {
  const [ano, setAno] = useState(Number(hoje().slice(0, 4)));
  const podeExportar = useAcesso()("relatorios", "exportar");

  return (
    <>
      <div className={estilos.filtros}>
        <span className={estilos.espaco} />
        {podeExportar && (
          <Dropdown
            trigger={["click"]}
            menu={{
              // Baixa direto da API (o cookie da sessão vai junto): CSV que abre no Excel.
              items: [
                { key: "parcelas", label: `Parcelas de ${ano} (pagas e a pagar)` },
                { key: "extrato", label: `Extrato de ${ano} (entradas e saídas)` },
              ],
              onClick: ({ key }) => {
                window.location.href = `/api/exportacao/${key}.csv?de=${ano}-01-01&ate=${ano}-12-31`;
              },
            }}
          >
            <Button icon={<Download className={estilos.icone} aria-hidden />}>Exportar CSV</Button>
          </Dropdown>
        )}
        <BotaoPdf titulo={`Relatório ${ano}`} />
      </div>
      <p className="so-impressao">
        Visão geral de {ano} · gerado em {formatarData(hoje())}
      </p>
      <div className={estilos.grade}>
        <Cartao
          titulo="Mês a mês"
          acoes={
            <Navegador
              rotulo={String(ano)}
              aoVoltar={() => setAno(ano - 1)}
              aoAvancar={() => setAno(ano + 1)}
            />
          }
        >
          <MesAMes ano={ano} />
        </Cartao>
        <PorCategoria ano={ano} />
        <Previsao />
      </div>
    </>
  );
}
