import type { FormaPagamento as FormaPagamentoResposta, FormaPagamentoInput } from "@prumo/shared";
import { Not, Raw } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import * as contas from "../contas/contas.service.ts";
import { FormaPagamento } from "./forma-pagamento.entity.ts";

const repositorio = () => dataSource.getRepository(FormaPagamento);

function paraResposta(forma: FormaPagamento): FormaPagamentoResposta {
  const { id, nome, tipo, uso, contaId, detalhes, observacao, ativa } = forma;
  // O banco garante tipo e detalhes coerentes (só entram depois de validados pelo schema).
  return { id, nome, tipo, uso, contaId, detalhes, observacao, ativa } as FormaPagamentoResposta;
}

/** Mensagem clara antes de bater no índice único (que continua garantindo a regra). */
async function garantirNomeLivre(nome: string, ignorarId?: string): Promise<void> {
  const existe = await repositorio().existsBy({
    nome: Raw((coluna) => `lower(${coluna}) = lower(:nome)`, { nome }),
    ...(ignorarId && { id: Not(ignorarId) }),
  });
  if (existe) throw new AppError("Já existe uma forma de pagamento com este nome.", 409);
}

async function buscar(id: string): Promise<FormaPagamento> {
  const forma = await repositorio().findOneBy({ id });
  if (!forma) throw new AppError("Forma de pagamento não encontrada.", 404);
  return forma;
}

/** Para baixas: forma ativa, que sirva para pagar (despesa) ou receber (receita). */
export async function garantirParaBaixa(
  id: string,
  natureza: "despesa" | "receita",
): Promise<void> {
  const forma = await repositorio().findOneBy({ id, ativa: true });
  if (!forma) throw new AppError("Selecione uma forma de pagamento ativa.", 422);
  // Compra no crédito vai para a fatura do cartão, que chega na próxima fase.
  if (forma.tipo === "credito") {
    throw new AppError("Pagamentos no cartão de crédito ainda não estão disponíveis.", 422);
  }
  const usoAceito = natureza === "despesa" ? "pagamentos" : "recebimentos";
  if (forma.uso !== usoAceito && forma.uso !== "ambos") {
    const acao = natureza === "despesa" ? "pagar" : "receber";
    throw new AppError(`Esta forma de pagamento não está liberada para ${acao}.`, 422);
  }
}

export async function listar(): Promise<FormaPagamentoResposta[]> {
  const formas = await repositorio().find({ order: { nome: "ASC" } });
  return formas.map(paraResposta);
}

export async function criar(dados: FormaPagamentoInput): Promise<FormaPagamentoResposta> {
  await garantirNomeLivre(dados.nome);
  if (dados.contaId) await contas.garantirAtiva(dados.contaId);
  return paraResposta(await repositorio().save(repositorio().create(dados)));
}

export async function atualizar(
  id: string,
  dados: FormaPagamentoInput,
): Promise<FormaPagamentoResposta> {
  const forma = await buscar(id);
  await garantirNomeLivre(dados.nome, id);
  // Só valida ao trocar de conta: a forma pode continuar apontando para uma conta desativada.
  if (dados.contaId && dados.contaId !== forma.contaId) await contas.garantirAtiva(dados.contaId);
  return paraResposta(await repositorio().save(repositorio().merge(forma, dados)));
}

/** Só exclui se nada usa a forma; caso contrário, o banco recusa (409) e ela pode ser desativada. */
export async function excluir(id: string): Promise<void> {
  await repositorio().remove(await buscar(id));
}
