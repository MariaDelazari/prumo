import type { Meta as MetaResposta, MetaInput, MovimentoMetaInput } from "@prumo/shared";
import { In } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import type { Usuario } from "../auth/usuario.entity.ts";
import * as usuarios from "../usuarios/usuarios.service.ts";
import { Meta, MetaParticipante, MovimentoMeta } from "./meta.entity.ts";

const SO_O_DONO = "Só quem criou a meta pode alterá-la.";

const guardadoDe = (movimentos: MovimentoMeta[]) =>
  movimentos.reduce((s, m) => s + (m.tipo === "aporte" ? m.valor : -m.valor), 0);

const resumo = (u?: Usuario) => ({ id: u?.id ?? "", nome: u?.nome ?? "" });

/** Carrega junto quem é dono, quem participa e quem fez cada movimento. */
const RELACOES = {
  usuario: true,
  movimentos: { usuario: true },
  participantes: { usuario: true },
} as const;

function paraResposta(meta: Meta): MetaResposta {
  const movimentos = [...(meta.movimentos ?? [])].sort(
    (a, b) => b.data.localeCompare(a.data) || b.criadoEm.getTime() - a.criadoEm.getTime(),
  );
  return {
    id: meta.id,
    nome: meta.nome,
    valorAlvo: meta.valorAlvo,
    prazo: meta.prazo,
    icone: meta.icone,
    cor: meta.cor,
    motivo: meta.motivo,
    ativa: meta.ativa,
    guardado: guardadoDe(movimentos),
    dono: resumo(meta.usuario),
    souDono: meta.usuarioId === dono(),
    participantes: (meta.participantes ?? [])
      .map((p) => resumo(p.usuario))
      .sort((a, b) => a.nome.localeCompare(b.nome)),
    movimentos: movimentos.map(({ id, tipo, valor, data, observacao, usuario }) => ({
      id,
      tipo,
      valor,
      data,
      observacao,
      autor: resumo(usuario),
    })),
  };
}

/** A meta é do usuário ou foi compartilhada com ele; `soDono` para editar, excluir e compartilhar. */
async function buscar(id: string, soDono = false): Promise<Meta> {
  const meta = await dataSource.manager.findOne(Meta, { where: { id }, relations: RELACOES });
  const eu = dono();
  const participa = meta?.participantes?.some((p) => p.usuarioId === eu) ?? false;
  if (!meta || (meta.usuarioId !== eu && !participa)) {
    throw new AppError("Meta não encontrada.", 404);
  }
  if (soDono && meta.usuarioId !== eu) throw new AppError(SO_O_DONO, 403);
  return meta;
}

/** As metas do usuário e as compartilhadas com ele. */
export async function listar(): Promise<MetaResposta[]> {
  const eu = dono();
  const ids = await dataSource
    .createQueryBuilder(Meta, "m")
    .select("m.id", "id")
    .where("m.usuario_id = :eu", { eu })
    .orWhere("m.id IN (SELECT p.meta_id FROM meta_participantes p WHERE p.usuario_id = :eu)")
    .getRawMany<{ id: string }>();
  if (ids.length === 0) return [];
  const metas = await dataSource.manager.find(Meta, {
    where: { id: In(ids.map((m) => m.id)) },
    relations: RELACOES,
    order: { criadaEm: "ASC" },
  });
  return metas.map(paraResposta);
}

export async function criar(dados: MetaInput): Promise<MetaResposta> {
  const meta = await dataSource.manager.save(dataSource.manager.create(Meta, dados));
  return paraResposta(await buscar(meta.id));
}

export async function atualizar(id: string, dados: MetaInput): Promise<MetaResposta> {
  const meta = await buscar(id, true);
  await dataSource.manager.update(Meta, { id }, dados);
  return paraResposta({ ...meta, ...dados });
}

/** Excluir a meta apaga os movimentos dela (é só um controle, não mexe em contas). */
export async function excluir(id: string): Promise<void> {
  await dataSource.manager.delete(Meta, { id: (await buscar(id, true)).id });
}

/** Substitui com quem a caixinha é compartilhada: só usuários ativos, e não o próprio dono. */
export async function compartilhar(id: string, usuarioIds: string[]): Promise<MetaResposta> {
  await buscar(id, true);
  const validos = new Set((await usuarios.outrosAtivos(dono())).map((u) => u.id));
  if (usuarioIds.some((u) => !validos.has(u))) {
    throw new AppError("Selecione usuários ativos para compartilhar.", 422);
  }
  await dataSource.transaction(async (manager) => {
    await manager.delete(MetaParticipante, { metaId: id });
    const unicos = [...new Set(usuarioIds)];
    if (unicos.length) {
      await manager.insert(
        MetaParticipante,
        unicos.map((usuarioId) => ({ metaId: id, usuarioId })),
      );
    }
  });
  return paraResposta(await buscar(id));
}

/** Guardar ou retirar: o dono e quem participa da caixinha. */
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

/** Quem registrou o movimento pode desfazê-lo; o dono da meta, qualquer um. */
export async function excluirMovimento(movimentoId: string): Promise<MetaResposta> {
  const movimento = await dataSource.manager.findOneBy(MovimentoMeta, { id: movimentoId });
  if (!movimento) throw new AppError("Movimento não encontrado.", 404);
  const meta = await buscar(movimento.metaId);
  const eu = dono();
  if (movimento.usuarioId !== eu && meta.usuarioId !== eu) {
    throw new AppError("Só quem registrou ou o dono da meta pode excluir este movimento.", 403);
  }
  await dataSource.manager.delete(MovimentoMeta, { id: movimentoId });
  return paraResposta(await buscar(movimento.metaId));
}

/** Para escolher com quem compartilhar. */
export async function pessoasParaCompartilhar() {
  return usuarios.outrosAtivos(dono());
}
