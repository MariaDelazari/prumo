import { type Aviso, faltaNaFatura, pagamentoSai } from "@prumo/shared";
import * as faturas from "../cartoes/faturas.service.ts";
import * as categorias from "../categorias/categorias.service.ts";
import * as contas from "../contas/contas.service.ts";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";
import * as orcamentos from "../orcamentos/orcamentos.service.ts";
import { hoje } from "../../shared/datas.ts";

const DIAS_ANTES = 3;

const somarDias = (iso: string, dias: number) =>
  new Date(Date.parse(iso) + dias * 86_400_000).toISOString().slice(0, 10);
const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * O que pede atenção agora: contas e faturas vencidas ou vencendo nos próximos dias, e
 * categorias que passaram (ou estão quase passando) do orçamento do mês.
 */
export async function listar(): Promise<Aviso[]> {
  const dia = hoje();
  const limite = somarDias(dia, DIAS_ANTES);
  const avisos: Aviso[] = [];

  // Compras no cartão ficam de fora: são cobradas pela fatura.
  const abertas = (await lancamentos.listarParcelas({ ate: limite, pendentes: "true" })).filter(
    (p) => !p.cartaoId,
  );
  const falta = (p: { valor: number; valorPago: number }) => p.valor - p.valorPago;
  const vencidas = abertas.filter((p) => p.vencimento < dia);
  if (vencidas.length) {
    const pagar = vencidas.filter((p) => pagamentoSai(p.natureza));
    const receber = vencidas.filter((p) => !pagamentoSai(p.natureza));
    avisos.push({
      id: "vencidas",
      gravidade: "alerta",
      titulo: `${plural(vencidas.length, "conta vencida", "contas vencidas")}`,
      detalhe: [
        pagar.length && `${reais(pagar.reduce((s, p) => s + falta(p), 0))} a pagar`,
        receber.length && `${reais(receber.reduce((s, p) => s + falta(p), 0))} a receber`,
      ]
        .filter(Boolean)
        .join(" · "),
      link: "/lancamentos?filtro=vencidos",
    });
  }
  for (const p of abertas.filter((p) => p.vencimento >= dia)) {
    avisos.push({
      id: `parcela-${p.id}`,
      gravidade: "atencao",
      titulo: `${p.descricao} ${p.vencimento === dia ? "vence hoje" : `vence em ${dataBr(p.vencimento)}`}`,
      detalhe: `${pagamentoSai(p.natureza) ? "A pagar" : "A receber"} ${reais(falta(p))}`,
      link: `/lancamentos/${p.lancamentoId}`,
    });
  }

  for (const f of await faturas.listar({ ate: limite, pendentes: "true" })) {
    const vencida = f.vencimento < dia;
    avisos.push({
      id: `fatura-${f.id}`,
      gravidade: vencida ? "alerta" : "atencao",
      titulo: vencida
        ? `Fatura vencida em ${dataBr(f.vencimento)}`
        : `Fatura ${f.vencimento === dia ? "vence hoje" : `vence em ${dataBr(f.vencimento)}`}`,
      detalhe: `Falta pagar ${reais(faltaNaFatura(f))}`,
      link: `/lancamentos/faturas/${f.id}`,
    });
  }

  // Dinheiro em espécie não fica negativo: falta lançar algo, ou algo foi lançado na conta errada.
  // Conta de banco pode ficar (cheque especial), então não entra aqui.
  for (const conta of await contas.listar()) {
    if (conta.tipo !== "carteira" || !conta.ativa || conta.saldoAtual >= 0) continue;
    avisos.push({
      id: `negativa-${conta.id}`,
      gravidade: "alerta",
      titulo: `${conta.nome} está negativa`,
      detalhe: `Saldo de ${reais(conta.saldoAtual)}. Confira os lançamentos ou faça um ajuste.`,
      link: `/lancamentos?filtro=todos`,
    });
  }

  // Orçamento do mês: passou do limite, ou já usou 90% dele.
  const mes = dia.slice(0, 7);
  const limites = await orcamentos.doMes(mes);
  if (limites.length) {
    const ultimoDia = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0))
      .toISOString()
      .slice(0, 10);
    const gastos = await lancamentos.despesasPorCategoria(`${mes}-01`, ultimoDia);
    const nomes = new Map((await categorias.listar()).map((c) => [c.id, c.nome]));
    for (const item of limites) {
      const gasto = gastos.find((g) => g.categoriaId === item.categoriaId)?.total ?? 0;
      if (gasto < item.limite * 0.9) continue;
      const passou = gasto > item.limite;
      avisos.push({
        id: `orcamento-${item.categoriaId}-${mes}`,
        gravidade: passou ? "alerta" : "atencao",
        titulo: `${nomes.get(item.categoriaId) ?? "Categoria"} ${passou ? "passou do orçamento" : "está perto do limite"}`,
        detalhe: `${reais(gasto)} de ${reais(item.limite)} no mês`,
        link: "/orcamento",
      });
    }
  }
  return avisos;
}
