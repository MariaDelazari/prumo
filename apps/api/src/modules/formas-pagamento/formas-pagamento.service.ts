import type {
  DetalhesCredito,
  FormaPagamento as FormaPagamentoResposta,
  FormaPagamentoInput,
} from "@prumo/shared";
import { Not, Raw } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { excluirAuditado, instantaneo, salvarAuditado } from "../auditoria/auditoria.service.ts";
import { AppError } from "../../shared/errors.ts";
import * as contas from "../contas/contas.service.ts";
import { FormaPagamento } from "./forma-pagamento.entity.ts";

const ENTIDADE = "forma_pagamento";

const repositorio = () => dataSource.getRepository(FormaPagamento);

function paraResposta(forma: FormaPagamento): FormaPagamentoResposta {
  const { id, nome, tipo, uso, contaId, detalhes, observacao, ativa } = forma;
  // O banco garante tipo e detalhes coerentes (só entram depois de validados pelo schema).
  return { id, nome, tipo, uso, contaId, detalhes, observacao, ativa } as FormaPagamentoResposta;
}

/** Mensagem clara antes de bater no índice único (que continua garantindo a regra). */
async function garantirNomeLivre(nome: string, ignorarId?: string): Promise<void> {
  const existe = await repositorio().existsBy({
    usuarioId: dono(),
    nome: Raw((coluna) => `lower(${coluna}) = lower(:nome)`, { nome }),
    ...(ignorarId && { id: Not(ignorarId) }),
  });
  if (existe) throw new AppError("Já existe uma forma de pagamento com este nome.", 409);
}

async function buscar(id: string): Promise<FormaPagamento> {
  const forma = await repositorio().findOneBy({ usuarioId: dono(), id });
  if (!forma) throw new AppError("Forma de pagamento não encontrada.", 404);
  return forma;
}

/** Para baixas: forma ativa, que sirva para pagar (despesa) ou receber (receita). */
export async function garantirParaBaixa(
  id: string,
  natureza: "despesa" | "receita",
): Promise<void> {
  const forma = await repositorio().findOneBy({ usuarioId: dono(), id, ativa: true });
  if (!forma) throw new AppError("Selecione uma forma de pagamento ativa.", 422);
  // No cartão de crédito, a compra vai para a fatura (opção "Cartão de crédito" do lançamento).
  if (forma.tipo === "credito") {
    throw new AppError("Compra no cartão de crédito vai para a fatura, não sai da conta.", 422);
  }
  const usoAceito = natureza === "despesa" ? "pagamentos" : "recebimentos";
  if (forma.uso !== usoAceito && forma.uso !== "ambos") {
    const acao = natureza === "despesa" ? "pagar" : "receber";
    throw new AppError(`Esta forma de pagamento não está liberada para ${acao}.`, 422);
  }
}

/** O que as faturas e as compras precisam de um cartão de crédito. */
export interface DadosCartao extends DetalhesCredito {
  id: string;
  nome: string;
  contaId: string;
  ativa: boolean;
}

function paraCartao(forma: FormaPagamento): DadosCartao {
  const detalhes = forma.detalhes as DetalhesCredito;
  return {
    id: forma.id,
    nome: forma.nome,
    contaId: forma.contaId,
    ativa: forma.ativa,
    ...detalhes,
  };
}

/** Os cartões de crédito (formas do tipo crédito), ativos ou não. */
export async function cartoes(): Promise<DadosCartao[]> {
  const formas = await repositorio().find({
    where: { usuarioId: dono(), tipo: "credito" },
    order: { nome: "ASC" },
  });
  return formas.map(paraCartao);
}

/** Para lançar compras: só em cartão de crédito ativo. */
export async function garantirCartaoAtivo(id: string): Promise<DadosCartao> {
  const forma = await repositorio().findOneBy({
    usuarioId: dono(),
    id,
    tipo: "credito",
    ativa: true,
  });
  if (!forma) throw new AppError("Selecione um cartão de crédito ativo.", 422);
  return paraCartao(forma);
}

export async function listar(): Promise<FormaPagamentoResposta[]> {
  const formas = await repositorio().find({ where: { usuarioId: dono() }, order: { nome: "ASC" } });
  return formas.map(paraResposta);
}

export async function criar(dados: FormaPagamentoInput): Promise<FormaPagamentoResposta> {
  await garantirNomeLivre(dados.nome);
  if (dados.contaId) await contas.garantirAtiva(dados.contaId);
  return paraResposta(await salvarAuditado(ENTIDADE, FormaPagamento, repositorio().create(dados)));
}

export async function atualizar(
  id: string,
  dados: FormaPagamentoInput,
): Promise<FormaPagamentoResposta> {
  const forma = await buscar(id);
  const antes = instantaneo(forma);
  await garantirNomeLivre(dados.nome, id);
  // Só valida ao trocar de conta: a forma pode continuar apontando para uma conta desativada.
  if (dados.contaId && dados.contaId !== forma.contaId) await contas.garantirAtiva(dados.contaId);
  return paraResposta(
    await salvarAuditado(ENTIDADE, FormaPagamento, repositorio().merge(forma, dados), antes),
  );
}

/** Só exclui se nada usa a forma; caso contrário, o banco recusa (409) e ela pode ser desativada. */
export async function excluir(id: string): Promise<void> {
  await excluirAuditado(ENTIDADE, FormaPagamento, await buscar(id));
}
