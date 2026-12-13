import {
  type Aviso,
  faltaNaFatura,
  pagamentoSai,
  type Permissoes,
  pode,
  progressoMeta,
} from "@prumo/shared";
import { MoreThan } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { Auditoria } from "../auditoria/auditoria.entity.ts";
import * as faturas from "../cartoes/faturas.service.ts";
import * as categorias from "../categorias/categorias.service.ts";
import * as contas from "../contas/contas.service.ts";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";
import * as metas from "../metas/metas.service.ts";
import * as orcamentos from "../orcamentos/orcamentos.service.ts";
import { hoje } from "../../shared/datas.ts";

const DIAS_ANTES = 3;
/** A partir de quantas senhas ou códigos errados em 24 horas quem vê os Logs é avisado. */
const FALHAS_DE_LOGIN_SUSPEITAS = 5;

const somarDias = (iso: string, dias: number) =>
  new Date(Date.parse(iso) + dias * 86_400_000).toISOString().slice(0, 10);
const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * O que pede atenção agora: contas e faturas vencidas ou vencendo nos próximos dias, contas
 * do mês que passam do saldo, categorias perto do limite do orçamento e o andamento das metas.
 */
export async function listar(permissoes: Permissoes): Promise<Aviso[]> {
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

  const mes = dia.slice(0, 7);
  const ultimoDia = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);

  // O que ainda falta pagar e receber até o fim do mês, contra o saldo de hoje.
  const ateFimDoMes = (
    await lancamentos.listarParcelas({ ate: ultimoDia, pendentes: "true" })
  ).filter((p) => !p.cartaoId);
  const aPagar =
    ateFimDoMes.filter((p) => pagamentoSai(p.natureza)).reduce((s, p) => s + falta(p), 0) +
    (await faturas.listar({ ate: ultimoDia, pendentes: "true" })).reduce(
      (s, f) => s + faltaNaFatura(f),
      0,
    );
  const aReceber = ateFimDoMes
    .filter((p) => !pagamentoSai(p.natureza))
    .reduce((s, p) => s + falta(p), 0);
  const saldo = (await contas.listar())
    .filter((c) => c.ativa)
    .reduce((s, c) => s + c.saldoAtual, 0);
  const sobra = saldo + aReceber - aPagar;
  if (aPagar > 0 && sobra < 0) {
    avisos.push({
      id: `mes-negativo-${mes}`,
      gravidade: "alerta",
      titulo: "As contas do mês passam do seu saldo",
      detalhe: `Contando o que falta receber, faltam ${reais(-sobra)} até o fim do mês.`,
      link: "/lancamentos?filtro=pagar",
    });
  }

  if (pode(permissoes, "metas")) avisos.push(...(await avisosDeMetas(dia)));

  // Orçamento do mês: passou do limite, ou já usou 90% dele.
  const limites = pode(permissoes, "orcamento") ? await orcamentos.doMes(mes) : [];
  if (limites.length) {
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

  // Segurança: muitas tentativas erradas de entrar (alguém pode estar tentando adivinhar).
  if (pode(permissoes, "logs")) {
    const desde = new Date(Date.now() - 86_400_000);
    const falhas = await dataSource
      .getRepository(Auditoria)
      .countBy({ acao: "falha_login", criadaEm: MoreThan(desde) });
    if (falhas >= FALHAS_DE_LOGIN_SUSPEITAS) {
      avisos.push({
        id: `login-suspeito-${hoje()}`,
        gravidade: "alerta",
        titulo: `${plural(falhas, "tentativa errada", "tentativas erradas")} de entrar em 24 horas`,
        detalhe: "Senha ou código errados. Veja nos Logs de quem e de onde vieram.",
        link: "/configuracoes/logs?acao=falha_login",
      });
    }
  }
  return avisos;
}

/**
 * Metas: a que chegou lá, a caixinha compartilhada com você, o prazo que passou e, a partir
 * do dia 20, o que falta guardar no mês para seguir o plano.
 */
async function avisosDeMetas(dia: string): Promise<Aviso[]> {
  const avisos: Aviso[] = [];
  for (const meta of (await metas.listar()).filter((m) => m.ativa)) {
    const p = progressoMeta(meta, dia);
    const link = `/metas/${meta.id}`;
    if (!meta.souDono) {
      avisos.push({
        id: `meta-compartilhada-${meta.id}`,
        gravidade: "info",
        titulo: `${meta.dono.nome} compartilhou ${meta.nome} com você`,
        detalhe: "Você pode ver, guardar e retirar nessa caixinha.",
        link,
      });
    }
    if (p.falta === 0) {
      avisos.push({
        id: `meta-alcancada-${meta.id}`,
        gravidade: "info",
        titulo: `Meta alcançada: ${meta.nome}`,
        detalhe: `Vocês juntaram ${reais(meta.guardado)}. Hora de comemorar!`,
        link,
      });
    } else if (meta.prazo && meta.prazo < dia) {
      avisos.push({
        id: `meta-prazo-${meta.id}`,
        gravidade: "atencao",
        titulo: `O prazo de ${meta.nome} passou`,
        detalhe: `Faltam ${reais(p.falta)}. Dá para ajustar a data na meta.`,
        link,
      });
    } else if (p.necessarioPorMes && Number(dia.slice(8, 10)) >= 20) {
      const faltaNoMes = p.necessarioPorMes - p.guardadoNoMes;
      if (faltaNoMes > 0) {
        avisos.push({
          id: `meta-mes-${meta.id}-${dia.slice(0, 7)}`,
          gravidade: "atencao",
          titulo: `Guarde ${reais(faltaNoMes)} em ${meta.nome} este mês`,
          detalhe: "É o que falta para seguir o plano até o prazo.",
          link,
        });
      }
    }
  }
  return avisos;
}
