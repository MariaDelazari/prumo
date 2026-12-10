import type { CartaoDados } from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import * as contas from "../contas/contas.service.ts";
import * as instituicoes from "../instituicoes/instituicoes.service.ts";
import { Cartao } from "./cartao.entity.ts";
import { Fatura } from "./fatura.entity.ts";

const repositorio = () => dataSource.getRepository(Cartao);

export async function buscar(id: string): Promise<Cartao> {
  const cartao = await repositorio().findOneBy({ id });
  if (!cartao) throw new AppError("Cartão não encontrado.", 404);
  return cartao;
}

/** Para lançar compras: só em cartão ativo. */
export async function garantirAtivo(id: string): Promise<Cartao> {
  const cartao = await repositorio().findOneBy({ id, ativa: true });
  if (!cartao) throw new AppError("Selecione um cartão ativo.", 422);
  return cartao;
}

export async function listar(): Promise<Cartao[]> {
  return repositorio().find({ order: { nome: "ASC" } });
}

/** Banco e conta só são conferidos quando mudam: um cartão antigo pode manter os desativados. */
async function validar(dados: CartaoDados, atual?: Cartao): Promise<void> {
  if (dados.instituicaoId && dados.instituicaoId !== atual?.instituicaoId) {
    await instituicoes.garantirAtiva(dados.instituicaoId);
  }
  if (dados.contaPagamentoId && dados.contaPagamentoId !== atual?.contaPagamentoId) {
    await contas.garantirAtiva(dados.contaPagamentoId);
  }
}

export async function criar(dados: CartaoDados): Promise<Cartao> {
  await validar(dados);
  return repositorio().save(repositorio().create(dados));
}

/**
 * Mudar os dias de fechamento e vencimento vale para as próximas compras; as faturas que já
 * existem continuam com as datas que tinham.
 */
export async function atualizar(id: string, dados: CartaoDados): Promise<Cartao> {
  const cartao = await buscar(id);
  await validar(dados, cartao);
  repositorio().merge(cartao, dados);
  return repositorio().save(cartao);
}

/** Só exclui cartão sem compras; com compras, o banco recusa (409) e ele pode ser desativado. */
export async function excluir(id: string): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const cartao = await manager.findOneBy(Cartao, { id });
    if (!cartao) throw new AppError("Cartão não encontrado.", 404);
    // Faturas vazias (de compras canceladas) não impedem a exclusão; com parcelas, o banco recusa.
    await manager.delete(Fatura, { cartaoId: id });
    await manager.remove(cartao);
  });
}

/** Fatura do cartão naquele mês; criada na primeira compra que cai nela. */
export async function garantirFatura(
  manager: EntityManager,
  cartaoId: string,
  datas: { competencia: string; fechamento: string; vencimento: string },
): Promise<string> {
  await manager
    .createQueryBuilder()
    .insert()
    .into(Fatura)
    .values({ cartaoId, ...datas })
    .orIgnore()
    .execute();
  const fatura = await manager.findOneByOrFail(Fatura, {
    cartaoId,
    competencia: datas.competencia,
  });
  return fatura.id;
}
