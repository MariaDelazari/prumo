import type { Categoria as CategoriaResposta, CategoriaInput } from "@prumo/shared";
import { IsNull, Not, Raw } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { excluirAuditado, instantaneo, salvarAuditado } from "../auditoria/auditoria.service.ts";
import { AppError } from "../../shared/errors.ts";
import { Categoria } from "./categoria.entity.ts";

const ENTIDADE = "categoria";

const repositorio = () => dataSource.getRepository(Categoria);

function paraResposta(categoria: Categoria): CategoriaResposta {
  const { id, nome, tipo, paiId, icone, cor, ativa } = categoria;
  return { id, nome, tipo, paiId, icone, cor, ativa };
}

/** Mensagem clara antes de bater no índice único (que continua garantindo a regra). */
async function garantirNomeLivre(dados: CategoriaInput, ignorarId?: string): Promise<void> {
  const existe = await repositorio().existsBy({
    usuarioId: dono(),
    nome: Raw((coluna) => `lower(${coluna}) = lower(:nome)`, { nome: dados.nome }),
    tipo: dados.tipo,
    paiId: dados.paiId ?? IsNull(),
    ...(ignorarId && { id: Not(ignorarId) }),
  });
  if (existe) throw new AppError("Já existe uma categoria com este nome aqui.", 409);
}

async function buscar(id: string): Promise<Categoria> {
  const categoria = await repositorio().findOneBy({ usuarioId: dono(), id });
  if (!categoria) throw new AppError("Categoria não encontrada.", 404);
  return categoria;
}

/** Só dois níveis, e a subcategoria segue o tipo da mãe. */
async function garantirPaiValido(dados: CategoriaInput, paiAtual?: string | null): Promise<void> {
  if (!dados.paiId) return;
  const pai = await repositorio().findOneBy({ usuarioId: dono(), id: dados.paiId });
  // Ativa só é exigida ao escolher a mãe: uma subcategoria antiga pode continuar onde está.
  if (!pai || (dados.paiId !== paiAtual && !pai.ativa)) {
    throw new AppError("Selecione uma categoria ativa.", 422);
  }
  if (pai.paiId) throw new AppError("Uma subcategoria não pode ter subcategorias.", 422);
  if (pai.tipo !== dados.tipo) {
    throw new AppError("A subcategoria precisa ser do mesmo tipo da categoria.", 422);
  }
}

/**
 * Para lançamentos: a categoria precisa ser do mesmo tipo (despesa ou receita) e estar ativa,
 * exceto se já era a do lançamento (um lançamento antigo continua na categoria desativada).
 */
export async function garantirParaLancamento(
  id: string,
  tipo: CategoriaInput["tipo"],
  atual?: string,
): Promise<void> {
  const categoria = await repositorio().findOneBy({ usuarioId: dono(), id });
  if (!categoria || (id !== atual && !categoria.ativa)) {
    throw new AppError("Selecione uma categoria ativa.", 422);
  }
  if (categoria.tipo !== tipo) {
    const nome = tipo === "despesa" ? "despesa" : "receita";
    throw new AppError(`Selecione uma categoria de ${nome}.`, 422);
  }
}

export async function listar(): Promise<CategoriaResposta[]> {
  const categorias = await repositorio().find({
    where: { usuarioId: dono() },
    order: { nome: "ASC" },
  });
  return categorias.map(paraResposta);
}

export async function criar(dados: CategoriaInput): Promise<CategoriaResposta> {
  await garantirPaiValido(dados);
  await garantirNomeLivre(dados);
  return paraResposta(await salvarAuditado(ENTIDADE, Categoria, repositorio().create(dados)));
}

export async function atualizar(id: string, dados: CategoriaInput): Promise<CategoriaResposta> {
  const categoria = await buscar(id);
  const antes = instantaneo(categoria);
  if (dados.paiId === id)
    throw new AppError("Uma categoria não pode ficar dentro dela mesma.", 422);
  await garantirPaiValido(dados, categoria.paiId);

  const temFilhas = await repositorio().existsBy({ usuarioId: dono(), paiId: id });
  if (temFilhas && dados.paiId) {
    throw new AppError("Uma categoria com subcategorias não pode virar subcategoria.", 422);
  }
  if (temFilhas && dados.tipo !== categoria.tipo) {
    throw new AppError("Não é possível trocar o tipo de uma categoria com subcategorias.", 422);
  }

  await garantirNomeLivre(dados, id);
  return paraResposta(
    await salvarAuditado(ENTIDADE, Categoria, repositorio().merge(categoria, dados), antes),
  );
}

/** Só exclui se nada usa a categoria (nem subcategorias); senão o banco recusa (409). */
export async function excluir(id: string): Promise<void> {
  await excluirAuditado(ENTIDADE, Categoria, await buscar(id));
}
