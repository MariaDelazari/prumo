import type { Instituicao as InstituicaoResposta, InstituicaoInput } from "@prumo/shared";
import { Not, Raw } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { excluirAuditado, instantaneo, salvarAuditado } from "../auditoria/auditoria.service.ts";
import { AppError } from "../../shared/errors.ts";
import { Instituicao } from "./instituicao.entity.ts";

const ENTIDADE = "instituicao";

const repositorio = () => dataSource.getRepository(Instituicao);

function paraResposta({ id, nome, ispb, ativa }: Instituicao): InstituicaoResposta {
  return { id, nome, ispb, ativa };
}

/** Mensagem clara antes de bater no índice único (que continua garantindo a regra). */
async function garantirNomeLivre(nome: string, ignorarId?: string): Promise<void> {
  const existe = await repositorio().existsBy({
    usuarioId: dono(),
    nome: Raw((coluna) => `lower(${coluna}) = lower(:nome)`, { nome }),
    ...(ignorarId && { id: Not(ignorarId) }),
  });
  if (existe) throw new AppError("Já existe uma instituição com este nome.", 409);
}

async function buscar(id: string): Promise<Instituicao> {
  const instituicao = await repositorio().findOneBy({ usuarioId: dono(), id });
  if (!instituicao) throw new AppError("Instituição não encontrada.", 404);
  return instituicao;
}

/** Usado por outros módulos (ex.: contas) antes de vincular algo a uma instituição. */
export async function garantirAtiva(id: string): Promise<void> {
  const ativa = await repositorio().existsBy({ usuarioId: dono(), id, ativa: true });
  if (!ativa) throw new AppError("Selecione uma instituição ativa.", 422);
}

export async function listar(): Promise<InstituicaoResposta[]> {
  const instituicoes = await repositorio().find({
    where: { usuarioId: dono() },
    order: { nome: "ASC" },
  });
  return instituicoes.map(paraResposta);
}

export async function criar(dados: InstituicaoInput): Promise<InstituicaoResposta> {
  await garantirNomeLivre(dados.nome);
  return paraResposta(await salvarAuditado(ENTIDADE, Instituicao, repositorio().create(dados)));
}

export async function atualizar(id: string, dados: InstituicaoInput): Promise<InstituicaoResposta> {
  const instituicao = await buscar(id);
  const antes = instantaneo(instituicao);
  await garantirNomeLivre(dados.nome, id);
  return paraResposta(
    await salvarAuditado(ENTIDADE, Instituicao, repositorio().merge(instituicao, dados), antes),
  );
}

/** Só exclui se nada usa a instituição; caso contrário, o banco recusa (409) e ela pode ser desativada. */
export async function excluir(id: string): Promise<void> {
  await excluirAuditado(ENTIDADE, Instituicao, await buscar(id));
}
