import type { Meta as MetaResposta, MetaInput, MovimentoMetaInput } from "@prumo/shared";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import { Meta, MovimentoMeta } from "./meta.entity.ts";

const guardadoDe = (movimentos: MovimentoMeta[]) =>
  movimentos.reduce((s, m) => s + (m.tipo === "aporte" ? m.valor : -m.valor), 0);

function paraResposta(meta: Meta): MetaResposta {
  const movimentos = [...(meta.movimentos ?? [])].sort(
    (a, b) => b.data.localeCompare(a.data) || b.criadoEm.getTime() - a.criadoEm.getTime(),
  );
  return {
    id: meta.id,
    nome: meta.nome,
    valorAlvo: meta.valorAlvo,
    prazo: meta.prazo,
    ativa: meta.ativa,
    guardado: guardadoDe(movimentos),
    movimentos: movimentos.map(({ id, tipo, valor, data, observacao }) => ({
      id,
      tipo,
      valor,
      data,
      observacao,
    })),
  };
}

async function buscar(id: string): Promise<Meta> {
  const meta = await dataSource.manager.findOne(Meta, {
    where: { id },
    relations: { movimentos: true },
  });
  if (!meta) throw new AppError("Meta não encontrada.", 404);
  return meta;
}

export async function listar(): Promise<MetaResposta[]> {
  const metas = await dataSource.manager.find(Meta, {
    relations: { movimentos: true },
    order: { criadaEm: "ASC" },
  });
  return metas.map(paraResposta);
}

export async function criar(dados: MetaInput): Promise<MetaResposta> {
  const meta = await dataSource.manager.save(dataSource.manager.create(Meta, dados));
  return paraResposta({ ...meta, movimentos: [] });
}

export async function atualizar(id: string, dados: MetaInput): Promise<MetaResposta> {
  const meta = await buscar(id);
  dataSource.manager.merge(Meta, meta, dados);
  await dataSource.manager.save(meta);
  return paraResposta(meta);
}

/** Excluir a meta apaga os movimentos dela (é só um controle, não mexe em contas). */
export async function excluir(id: string): Promise<void> {
  await dataSource.manager.remove(await buscar(id));
}

export async function movimentar(id: string, dados: MovimentoMetaInput): Promise<MetaResposta> {
  const meta = await buscar(id);
  if (dados.tipo === "retirada" && dados.valor > guardadoDe(meta.movimentos ?? [])) {
    throw new AppError("Não dá para retirar mais do que está guardado.", 422);
  }
  await dataSource.manager.insert(MovimentoMeta, {
    metaId: id,
    tipo: dados.tipo,
    valor: dados.valor,
    data: dados.data,
    observacao: dados.observacao ?? null,
  });
  return paraResposta(await buscar(id));
}

export async function excluirMovimento(movimentoId: string): Promise<MetaResposta> {
  const movimento = await dataSource.manager.findOneBy(MovimentoMeta, { id: movimentoId });
  if (!movimento) throw new AppError("Movimento não encontrado.", 404);
  await dataSource.manager.remove(movimento);
  return paraResposta(await buscar(movimento.metaId));
}
