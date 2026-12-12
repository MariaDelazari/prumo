import type { Pessoa as PessoaResposta, PessoaDados } from "@prumo/shared";
import { Not } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { excluirAuditado, instantaneo, salvarAuditado } from "../auditoria/auditoria.service.ts";
import { AppError } from "../../shared/errors.ts";
import { Pessoa } from "./pessoa.entity.ts";

const ENTIDADE = "pessoa";

const repositorio = () => dataSource.getRepository(Pessoa);

function paraResposta(pessoa: Pessoa): PessoaResposta {
  const { id, tipo, nome, documento, relacionamentos, telefone, email, observacao } = pessoa;
  const { endereco, pix, ativa } = pessoa;
  return {
    id,
    tipo,
    nome,
    documento,
    relacionamentos,
    telefone,
    email,
    observacao,
    endereco,
    pix,
    ativa,
  };
}

/** Mensagem clara antes de bater no índice único (que continua garantindo a regra). */
async function garantirDocumentoLivre(dados: PessoaDados, ignorarId?: string): Promise<void> {
  if (!dados.documento) return;
  const existe = await repositorio().existsBy({
    usuarioId: dono(),
    documento: dados.documento,
    ...(ignorarId && { id: Not(ignorarId) }),
  });
  if (existe) {
    const tipo = dados.documento.length === 11 ? "CPF" : "CNPJ";
    throw new AppError(`Já existe uma pessoa com este ${tipo}.`, 409);
  }
}

async function buscar(id: string): Promise<Pessoa> {
  const pessoa = await repositorio().findOneBy({ usuarioId: dono(), id });
  if (!pessoa) throw new AppError("Pessoa não encontrada.", 404);
  return pessoa;
}

/** Para outros módulos: só se vincula algo novo a uma pessoa ativa. */
export async function garantirAtiva(id: string): Promise<void> {
  const ativa = await repositorio().existsBy({ usuarioId: dono(), id, ativa: true });
  if (!ativa) throw new AppError("Selecione uma pessoa ativa.", 422);
}

export async function listar(): Promise<PessoaResposta[]> {
  const pessoas = await repositorio().find({
    where: { usuarioId: dono() },
    order: { nome: "ASC" },
  });
  return pessoas.map(paraResposta);
}

export async function criar(dados: PessoaDados): Promise<PessoaResposta> {
  await garantirDocumentoLivre(dados);
  return paraResposta(await salvarAuditado(ENTIDADE, Pessoa, repositorio().create(dados)));
}

export async function atualizar(id: string, dados: PessoaDados): Promise<PessoaResposta> {
  const pessoa = await buscar(id);
  const antes = instantaneo(pessoa);
  await garantirDocumentoLivre(dados, id);
  return paraResposta(
    await salvarAuditado(ENTIDADE, Pessoa, repositorio().merge(pessoa, dados), antes),
  );
}

/** Só exclui se nada usa a pessoa; caso contrário, o banco recusa (409) e ela pode ser desativada. */
export async function excluir(id: string): Promise<void> {
  await excluirAuditado(ENTIDADE, Pessoa, await buscar(id));
}
