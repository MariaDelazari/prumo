import type { Conta as ContaResposta, ContaInput } from "@prumo/shared";
import { Not, Raw } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import * as instituicoes from "../instituicoes/instituicoes.service.ts";
import { Conta } from "./conta.entity.ts";

const repositorio = () => dataSource.getRepository(Conta);

function paraResposta(conta: Conta): ContaResposta {
  const { id, nome, tipo, instituicaoId, saldoInicial, dataSaldoInicial, ativa } = conta;
  return { id, nome, tipo, instituicaoId, saldoInicial, dataSaldoInicial, ativa };
}

/** Mensagem clara antes de bater no índice único (que continua garantindo a regra). */
async function garantirNomeLivre(nome: string, ignorarId?: string): Promise<void> {
  const existe = await repositorio().existsBy({
    nome: Raw((coluna) => `lower(${coluna}) = lower(:nome)`, { nome }),
    ...(ignorarId && { id: Not(ignorarId) }),
  });
  if (existe) throw new AppError("Já existe uma conta com este nome.", 409);
}

async function buscar(id: string): Promise<Conta> {
  const conta = await repositorio().findOneBy({ id });
  if (!conta) throw new AppError("Conta não encontrada.", 404);
  return conta;
}

/** Para outros módulos: só se vincula algo novo a uma conta ativa. */
export async function garantirAtiva(id: string): Promise<void> {
  const ativa = await repositorio().existsBy({ id, ativa: true });
  if (!ativa) throw new AppError("Selecione uma conta ativa.", 422);
}

export async function listar(): Promise<ContaResposta[]> {
  const contas = await repositorio().find({ order: { nome: "ASC" } });
  return contas.map(paraResposta);
}

export async function criar(dados: ContaInput): Promise<ContaResposta> {
  await garantirNomeLivre(dados.nome);
  if (dados.instituicaoId) await instituicoes.garantirAtiva(dados.instituicaoId);
  return paraResposta(await repositorio().save(repositorio().create(dados)));
}

export async function atualizar(id: string, dados: ContaInput): Promise<ContaResposta> {
  const conta = await buscar(id);
  await garantirNomeLivre(dados.nome, id);
  // Só valida ao trocar de instituição: uma conta antiga pode continuar na instituição desativada.
  if (dados.instituicaoId && dados.instituicaoId !== conta.instituicaoId) {
    await instituicoes.garantirAtiva(dados.instituicaoId);
  }
  return paraResposta(await repositorio().save(repositorio().merge(conta, dados)));
}

/** Só exclui se nada usa a conta; caso contrário, o banco recusa (409) e ela pode ser desativada. */
export async function excluir(id: string): Promise<void> {
  await repositorio().remove(await buscar(id));
}
