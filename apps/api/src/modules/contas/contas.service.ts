import type { Conta as ContaResposta, ContaInput } from "@prumo/shared";
import { type EntityManager, Not, Raw } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { excluirAuditado, instantaneo, salvarAuditado } from "../auditoria/auditoria.service.ts";
import { AppError } from "../../shared/errors.ts";
import * as instituicoes from "../instituicoes/instituicoes.service.ts";
import * as movimentacoes from "../movimentacoes/movimentacoes.service.ts";
import { Conta } from "./conta.entity.ts";

const ENTIDADE = "conta";

const repositorio = () => dataSource.getRepository(Conta);

/** `movimentado`: entradas menos saídas registradas na conta depois do saldo inicial. */
function paraResposta(conta: Conta, movimentado = 0): ContaResposta {
  const { id, nome, tipo, instituicaoId, saldoInicial, dataSaldoInicial, ativa } = conta;
  return {
    id,
    nome,
    tipo,
    instituicaoId,
    saldoInicial,
    dataSaldoInicial,
    ativa,
    saldoAtual: saldoInicial + movimentado,
  };
}

/** Mensagem clara antes de bater no índice único (que continua garantindo a regra). */
async function garantirNomeLivre(nome: string, ignorarId?: string): Promise<void> {
  const existe = await repositorio().existsBy({
    usuarioId: dono(),
    nome: Raw((coluna) => `lower(${coluna}) = lower(:nome)`, { nome }),
    ...(ignorarId && { id: Not(ignorarId) }),
  });
  if (existe) throw new AppError("Já existe uma conta com este nome.", 409);
}

async function buscar(id: string): Promise<Conta> {
  const conta = await repositorio().findOneBy({ usuarioId: dono(), id });
  if (!conta) throw new AppError("Conta não encontrada.", 404);
  return conta;
}

/** Para outros módulos: só se vincula algo novo a uma conta ativa. */
export async function garantirAtiva(id: string): Promise<{ dataSaldoInicial: string }> {
  const conta = await repositorio().findOneBy({ usuarioId: dono(), id, ativa: true });
  if (!conta) throw new AppError("Selecione uma conta ativa.", 422);
  return { dataSaldoInicial: conta.dataSaldoInicial };
}

/**
 * Saldo da conta ao fim do dia `data`. Com `manager` de uma transação e `travar`,
 * a conta fica travada até o fim dela (dois ajustes ao mesmo tempo não somam a diferença duas vezes).
 */
export async function saldoEm(
  id: string,
  data: string,
  manager: EntityManager = dataSource.manager,
  travar = false,
): Promise<number> {
  const conta = await manager.findOne(Conta, {
    where: { id, usuarioId: dono() },
    ...(travar && { lock: { mode: "pessimistic_write" as const } }),
  });
  if (!conta) throw new AppError("Conta não encontrada.", 404);
  if (data < conta.dataSaldoInicial) {
    throw new AppError("A data é anterior ao saldo inicial da conta.", 422);
  }
  return conta.saldoInicial + (await movimentacoes.somaAte(manager, id, data));
}

export async function listar(): Promise<ContaResposta[]> {
  const [contas, saldos] = await Promise.all([
    repositorio().find({ where: { usuarioId: dono() }, order: { nome: "ASC" } }),
    movimentacoes.saldosPorConta(),
  ]);
  return contas.map((conta) => paraResposta(conta, saldos.get(conta.id)));
}

export async function criar(dados: ContaInput): Promise<ContaResposta> {
  await garantirNomeLivre(dados.nome);
  if (dados.instituicaoId) await instituicoes.garantirAtiva(dados.instituicaoId);
  return paraResposta(await salvarAuditado(ENTIDADE, Conta, repositorio().create(dados)));
}

export async function atualizar(id: string, dados: ContaInput): Promise<ContaResposta> {
  const conta = await buscar(id);
  const antes = instantaneo(conta);
  await garantirNomeLivre(dados.nome, id);
  // Só valida ao trocar de instituição: uma conta antiga pode continuar na instituição desativada.
  if (dados.instituicaoId && dados.instituicaoId !== conta.instituicaoId) {
    await instituicoes.garantirAtiva(dados.instituicaoId);
  }
  const salva = await salvarAuditado(ENTIDADE, Conta, repositorio().merge(conta, dados), antes);
  return paraResposta(salva, (await movimentacoes.saldosPorConta()).get(id));
}

/** Só exclui se nada usa a conta; caso contrário, o banco recusa (409) e ela pode ser desativada. */
export async function excluir(id: string): Promise<void> {
  await excluirAuditado(ENTIDADE, Conta, await buscar(id));
}
