import {
  NATUREZAS_LANCAMENTO,
  type NaturezaLancamento,
  NOMES_NATUREZA_LANCAMENTO,
  pagamentoSai,
} from "@prumo/shared";
import { Empty, Input, Select, Skeleton } from "antd";
import { ArrowDownLeft, ArrowUpRight, Hourglass, Scale } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { BotaoPdf } from "../../components/BotaoPdf.tsx";
import { formatarData, formatarReais, hoje, periodoDoMes } from "../../lib/formatos.ts";
import { useCategorias } from "../categorias/api.ts";
import { useParcelas } from "../lancamentos/api.ts";
import { EtiquetaSituacao, situacaoNaTela, type SituacaoTela } from "../lancamentos/situacao.tsx";
import { usePessoas } from "../pessoas/api.ts";
import { CartaoMetrica, GradeMetricas } from "../../components/CartaoMetrica.tsx";
import estilos from "./RelatoriosPage.module.css";

const SITUACOES: { value: SituacaoTela; label: string }[] = [
  { value: "pendente", label: "Em aberto" },
  { value: "parcial", label: "Pago em parte" },
  { value: "vencida", label: "Vencida" },
  { value: "paga", label: "Paga" },
  { value: "cancelada", label: "Cancelada" },
];

/**
 * Lançamentos com filtros: período, tipo, categoria (a principal traz as subcategorias),
 * pessoa e situação. Os totais somam só o que está na lista.
 */
export function RelatorioLancamentos() {
  const mes = periodoDoMes(hoje().slice(0, 7));
  const [de, setDe] = useState(mes.de);
  const [ate, setAte] = useState(mes.ate);
  const [naturezas, setNaturezas] = useState<NaturezaLancamento[]>([]);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [pessoaId, setPessoaId] = useState<string | null>(null);
  const [situacoes, setSituacoes] = useState<SituacaoTela[]>([]);
  const [busca, setBusca] = useState("");
  const periodoValido = !!de && !!ate && de <= ate;
  const { data: parcelas, isPending } = useParcelas(periodoValido ? { de, ate } : { de, ate: de });
  const { data: categorias = [] } = useCategorias();
  const { data: pessoas = [] } = usePessoas();
  const dia = hoje();

  // A categoria principal inclui as subcategorias dela.
  const daCategoria = (id: string | null) =>
    !categoriaId ||
    id === categoriaId ||
    categorias.find((c) => c.id === id)?.paiId === categoriaId;
  const termo = busca.trim().toLowerCase();
  const lista = (parcelas ?? []).filter(
    (p) =>
      (!naturezas.length || naturezas.includes(p.natureza)) &&
      daCategoria(p.categoriaId) &&
      (!pessoaId || p.pessoaId === pessoaId) &&
      (!situacoes.length || situacoes.includes(situacaoNaTela(p, dia))) &&
      (!termo || p.descricao.toLowerCase().includes(termo)),
  );
  const ativas = lista.filter((p) => p.situacao !== "cancelada");
  const entradas = ativas.filter((p) => !pagamentoSai(p.natureza)).reduce((s, p) => s + p.valor, 0);
  const saidas = ativas.filter((p) => pagamentoSai(p.natureza)).reduce((s, p) => s + p.valor, 0);
  const emAberto = ativas.reduce((s, p) => s + (p.valor - p.valorPago), 0);
  const nomeCategoria = (id: string | null) => {
    const c = categorias.find((x) => x.id === id);
    if (!c) return "—";
    const mae = c.paiId && categorias.find((x) => x.id === c.paiId);
    return mae ? `${mae.nome} › ${c.nome}` : c.nome;
  };
  const nomePessoa = (id: string | null) => pessoas.find((x) => x.id === id)?.nome ?? "—";

  const resumoFiltros = [
    `${formatarData(de)} a ${formatarData(ate)}`,
    naturezas.length && naturezas.map((n) => NOMES_NATUREZA_LANCAMENTO[n]).join(", "),
    categoriaId && nomeCategoria(categoriaId),
    pessoaId && nomePessoa(pessoaId),
    situacoes.length &&
      situacoes.map((s) => SITUACOES.find((x) => x.value === s)?.label).join(", "),
    termo && `"${busca.trim()}"`,
  ].filter(Boolean);

  return (
    <div className={estilos.relatorio}>
      <div className={estilos.filtros}>
        <label className={estilos.periodo}>
          De
          <Input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </label>
        <label className={estilos.periodo}>
          até
          <Input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </label>
        <Select
          mode="multiple"
          allowClear
          placeholder="Todos os tipos"
          className={estilos.filtroSelect}
          value={naturezas}
          onChange={setNaturezas}
          options={NATUREZAS_LANCAMENTO.map((n) => ({
            value: n,
            label: NOMES_NATUREZA_LANCAMENTO[n],
          }))}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Todas as categorias"
          className={estilos.filtroSelect}
          value={categoriaId}
          onChange={(v) => setCategoriaId(v ?? null)}
          options={categorias.map((c) => ({ value: c.id, label: nomeCategoria(c.id) }))}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Todas as pessoas"
          className={estilos.filtroSelect}
          value={pessoaId}
          onChange={(v) => setPessoaId(v ?? null)}
          options={pessoas.map((p) => ({ value: p.id, label: p.nome }))}
        />
        <Select
          mode="multiple"
          allowClear
          placeholder="Qualquer situação"
          className={estilos.filtroSelect}
          value={situacoes}
          onChange={setSituacoes}
          options={SITUACOES}
        />
        <Input
          allowClear
          placeholder="Buscar pela descrição"
          className={estilos.filtroSelect}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <span className={estilos.espaco} />
        <BotaoPdf titulo="Lançamentos" />
      </div>
      <p className="so-impressao">
        Lançamentos · {resumoFiltros.join(" · ")} · gerado em {formatarData(dia)}
      </p>

      {!periodoValido ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Escolha um período válido." />
      ) : isPending ? (
        <Skeleton active />
      ) : (
        <>
          <GradeMetricas>
            <CartaoMetrica
              tom="entrada"
              icone={<ArrowDownLeft aria-hidden />}
              rotulo="Entradas"
              valor={formatarReais(entradas)}
              detalhe="Receitas no período"
            />
            <CartaoMetrica
              tom="saida"
              icone={<ArrowUpRight aria-hidden />}
              rotulo="Saídas"
              valor={formatarReais(saidas)}
              detalhe="Despesas no período"
            />
            <CartaoMetrica
              tom={entradas - saidas < 0 ? "saida" : "entrada"}
              icone={<Scale aria-hidden />}
              rotulo="Resultado"
              valor={formatarReais(entradas - saidas)}
              detalhe="Entradas menos saídas"
            />
            <CartaoMetrica
              tom="neutro"
              icone={<Hourglass aria-hidden />}
              rotulo="Ainda em aberto"
              valor={formatarReais(emAberto)}
              detalhe="O que falta pagar ou receber"
            />
          </GradeMetricas>
          {!lista.length ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nada com esses filtros." />
          ) : (
            <section className={estilos.cartaoTabela}>
              <table className={estilos.tabela}>
                <thead>
                  <tr>
                    <th>Vencimento</th>
                    <th>Descrição</th>
                    <th>Categoria</th>
                    <th>Pessoa</th>
                    <th>Situação</th>
                    <th className={estilos.numero}>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={p.id}>
                      <td>{formatarData(p.vencimento)}</td>
                      <td>
                        <Link to={`/lancamentos/${p.lancamentoId}`}>{p.descricao}</Link>
                        {p.totalParcelas > 1 && (
                          <small>
                            {" "}
                            {p.numero}/{p.totalParcelas}
                          </small>
                        )}
                      </td>
                      <td>{nomeCategoria(p.categoriaId)}</td>
                      <td>{nomePessoa(p.pessoaId)}</td>
                      <td>
                        <EtiquetaSituacao situacao={situacaoNaTela(p, dia)} natureza={p.natureza} />
                      </td>
                      <td
                        className={`${estilos.numero} ${pagamentoSai(p.natureza) ? estilos.negativo : estilos.positivo}`}
                      >
                        {pagamentoSai(p.natureza) ? "− " : "+ "}
                        {formatarReais(p.valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={5}>
                      {lista.length} {lista.length === 1 ? "parcela" : "parcelas"}
                    </td>
                    <td className={estilos.numero}>{formatarReais(entradas - saidas)}</td>
                  </tr>
                </tfoot>
              </table>
            </section>
          )}
        </>
      )}
    </div>
  );
}
