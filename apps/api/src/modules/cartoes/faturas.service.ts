import {
  type Cartao as CartaoResposta,
  type CartaoDados,
  type FaturaDetalhe,
  type Fatura as FaturaResposta,
  type FiltroFaturas,
  type PagamentoFatura,
  type PagamentoFaturaInput,
  faltaNaFatura,
} from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as contas from "../contas/contas.service.ts";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";
import type { Movimentacao } from "../movimentacoes/movimentacao.entity.ts";
import * as movimentacoes from "../movimentacoes/movimentacoes.service.ts";
import type { Cartao } from "./cartao.entity.ts";
import * as cartoes from "./cartoes.service.ts";
import { Fatura } from "./fatura.entity.ts";

const ENTIDADE = "fatura";

/** Hoje no fuso do servidor (a máquina de casa). */
const hoje = () => new Date().toLocaleDateString("sv-SE");

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function paraPagamento(m: Movimentacao): PagamentoFatura {
  const { id, contaId, data, valor, motivoAnulacao } = m;
  return {
    id,
    contaId,
    data,
    valor,
    motivoAnulacao,
    anuladaEm: m.anuladaEm?.toISOString() ?? null,
  };
}

/**
 * Todas as faturas de um cartão, em ordem, com os valores calculados: compras (parcelas),
 * pago (pagamentos não estornados) e o saldo anterior, que é o que a fatura de antes não pagou.
 */
async function calcular(manager: EntityManager, cartaoId: string): Promise<FaturaResposta[]> {
  const faturas = await manager.find(Fatura, {
    where: { cartaoId },
    order: { competencia: "ASC" },
  });
  const ids = faturas.map((f) => f.id);
  const compras = await lancamentos.comprasPorFatura(manager, ids);
  const pagamentos = await movimentacoes.pagamentosDeFaturas(manager, ids);
  const pagoDe = (id: string) =>
    pagamentos
      .filter((m) => m.faturaId === id && !m.anuladaEm)
      .reduce((soma, m) => soma + m.valor, 0);

  // O resto de uma fatura vencida só passa para a seguinte quando a seguinte fecha (como no
  // cartão de verdade); até lá, a vencida ainda pode ser paga.
  const dia = hoje();
  let saldoAnterior = 0;
  return faturas.map((f, i) => {
    const doMes = compras.get(f.id) ?? 0;
    const total = doMes + saldoAnterior;
    const pago = pagoDe(f.id);
    const proxima = faturas[i + 1];
    const transferido = proxima && proxima.fechamento <= dia ? Math.max(0, total - pago) : 0;
    const resposta: FaturaResposta = {
      id: f.id,
      cartaoId,
      competencia: f.competencia,
      fechamento: f.fechamento,
      vencimento: f.vencimento,
      compras: doMes,
      saldoAnterior,
      total,
      pago,
      transferido,
    };
    saldoAnterior = transferido;
    return resposta;
  });
}

export async function listar(filtro: FiltroFaturas): Promise<FaturaResposta[]> {
  const doCartao = filtro.cartaoId ? [{ id: filtro.cartaoId }] : await cartoes.listar();
  const todas = (await Promise.all(doCartao.map((c) => calcular(dataSource.manager, c.id)))).flat();
  return todas
    .filter(
      (f) =>
        (!filtro.de || f.vencimento >= filtro.de) &&
        (!filtro.ate || f.vencimento <= filtro.ate) &&
        (filtro.pendentes !== "true" || faltaNaFatura(f) > 0),
    )
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

export async function detalhar(id: string): Promise<FaturaDetalhe> {
  return detalharCom(dataSource.manager, id);
}

/** Cartões com o que ainda vai ser cobrado (compras − pagamentos) e o limite disponível. */
export async function cartoesComSaldo(): Promise<CartaoResposta[]> {
  const lista = await cartoes.listar();
  return Promise.all(
    lista.map(async (c) => paraCartao(c, await emAberto(dataSource.manager, c.id))),
  );
}

async function emAberto(manager: EntityManager, cartaoId: string): Promise<number> {
  const faturas = await calcular(manager, cartaoId);
  return faturas.reduce((soma, f) => soma + f.compras - f.pago, 0);
}

export function paraCartao(c: Cartao, aberto: number): CartaoResposta {
  const { id, nome, instituicaoId, final, limite, diaFechamento, diaVencimento } = c;
  const dados: CartaoDados = {
    nome,
    instituicaoId,
    final,
    limite,
    diaFechamento,
    diaVencimento,
    contaPagamentoId: c.contaPagamentoId,
    ativa: c.ativa,
  };
  return { id, ...dados, emAberto: aberto, disponivel: limite === null ? null : limite - aberto };
}

export async function comSaldo(cartao: Cartao): Promise<CartaoResposta> {
  return paraCartao(cartao, await emAberto(dataSource.manager, cartao.id));
}

/** Paga a fatura (toda ou parte). O que faltar passa para a próxima como saldo anterior. */
export async function pagar(
  manager: EntityManager,
  contexto: Contexto,
  faturaId: string,
  dados: PagamentoFaturaInput,
): Promise<FaturaDetalhe> {
  // Trava a fatura: dois pagamentos ao mesmo tempo não passam do total.
  const fatura = await manager.findOne(Fatura, {
    where: { id: faturaId },
    lock: { mode: "pessimistic_write" },
  });
  if (!fatura) throw new AppError("Fatura não encontrada.", 404);
  const conta = await contas.garantirAtiva(dados.contaId);
  if (dados.data < conta.dataSaldoInicial) {
    throw new AppError("A data é anterior ao saldo inicial da conta.", 422);
  }
  const calculada = (await calcular(manager, fatura.cartaoId)).find((f) => f.id === faturaId);
  const falta = calculada ? faltaNaFatura(calculada) : 0;
  if (falta <= 0) throw new AppError("Esta fatura já está paga.", 422);
  if (dados.valor > falta) {
    throw new AppError(`O valor é maior do que falta nesta fatura (${reais(falta)}).`, 422);
  }

  const pagamento = await movimentacoes.registrarPagamentoFatura(manager, { faturaId, ...dados });
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: faturaId,
    acao: "pagar",
    depois: paraPagamento(pagamento),
  });
  return detalharCom(manager, faturaId);
}

export async function estornarPagamento(
  manager: EntityManager,
  contexto: Contexto,
  pagamentoId: string,
  motivo: string,
): Promise<FaturaDetalhe> {
  const { faturaId } = await movimentacoes.buscarPagamentoFatura(manager, pagamentoId);
  await manager.findOne(Fatura, {
    where: { id: faturaId as string },
    lock: { mode: "pessimistic_write" },
  });
  const anulado = await movimentacoes.anular(manager, pagamentoId, motivo);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: faturaId as string,
    acao: "estornar",
    depois: paraPagamento(anulado),
  });
  return detalharCom(manager, faturaId as string);
}

/** Fatura com compras e pagamentos; dentro de uma transação, já vê o que ela mudou. */
async function detalharCom(manager: EntityManager, id: string): Promise<FaturaDetalhe> {
  const fatura = await manager.findOneBy(Fatura, { id });
  if (!fatura) throw new AppError("Fatura não encontrada.", 404);
  const calculada = (await calcular(manager, fatura.cartaoId)).find((f) => f.id === id);
  if (!calculada) throw new AppError("Fatura não encontrada.", 404);
  return {
    ...calculada,
    itens: await lancamentos.itensDaFatura(manager, id),
    pagamentos: (await movimentacoes.pagamentosDeFaturas(manager, [id])).map(paraPagamento),
  };
}
