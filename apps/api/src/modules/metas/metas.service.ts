import type { Meta as MetaResposta, MetaInput, MovimentoMetaInput } from "@prumo/shared";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import type { Usuario } from "../auth/usuario.entity.ts";
import { auditar } from "../auditoria/auditoria.service.ts";
import * as usuarios from "../usuarios/usuarios.service.ts";
import { type EntityManager, In } from "typeorm";
import { Meta, MetaParte, MetaParticipante, MovimentoMeta } from "./meta.entity.ts";

const ENTIDADE = "meta";

/** Os campos editáveis da meta, como ficam no histórico. */
const campos = (meta: Meta, dados: MetaInput) =>
  Object.fromEntries(Object.keys(dados).map((k) => [k, meta[k as keyof Meta]]));

const SO_O_DONO = "Só quem criou a meta pode alterá-la.";

const guardadoDe = (movimentos: MovimentoMeta[]) =>
  movimentos.reduce((s, m) => s + (m.tipo === "aporte" ? m.valor : -m.valor), 0);

const resumo = (u?: Usuario) => ({ id: u?.id ?? "", nome: u?.nome ?? "" });

/** Carrega junto quem é dono, quem participa e quem fez cada movimento. */
const RELACOES = {
  usuario: true,
  movimentos: { usuario: true },
  participantes: { usuario: true },
  partes: { usuario: true },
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
    partes: (meta.partes ?? [])
      .map((p) => ({ pessoa: resumo(p.usuario), valorAlvo: p.valorAlvo }))
      .sort((a, b) => b.valorAlvo - a.valorAlvo),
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
  const meta = await dataSource.transaction(async (manager) => {
    const criada = await manager.save(manager.create(Meta, dados));
    await auditar(
      { entidade: ENTIDADE, entidadeId: criada.id, acao: "criar", depois: dados },
      manager,
    );
    return criada;
  });
  return paraResposta(await buscar(meta.id));
}

export async function atualizar(id: string, dados: MetaInput): Promise<MetaResposta> {
  const meta = await buscar(id, true);
  // Com a meta de cada um, o alvo é a soma delas: não se muda à mão.
  const valorAlvo = meta.partes?.length ? meta.valorAlvo : dados.valorAlvo;
  await dataSource.transaction(async (manager) => {
    await manager.update(Meta, { id }, { ...dados, valorAlvo });
    await auditar(
      {
        entidade: ENTIDADE,
        entidadeId: id,
        acao: "editar",
        antes: campos(meta, dados),
        depois: { ...dados, valorAlvo },
      },
      manager,
    );
  });
  return paraResposta(await buscar(id));
}

/** O alvo da caixinha acompanha a soma das partes (se houver alguma). */
async function somarPartes(manager: EntityManager, metaId: string): Promise<void> {
  const [{ total }] = await manager.query(
    "SELECT COALESCE(SUM(valor_alvo), 0)::bigint AS total FROM meta_partes WHERE meta_id = $1",
    [metaId],
  );
  if (Number(total) > 0) await manager.update(Meta, { id: metaId }, { valorAlvo: Number(total) });
}

/** Quem está na caixinha diz quanto quer juntar; o alvo dela vira a soma de todos. */
export async function definirMinhaParte(
  id: string,
  valorAlvo: number | null,
): Promise<MetaResposta> {
  await buscar(id);
  const usuarioId = dono();
  await dataSource.transaction(async (manager) => {
    // Trava a meta: duas pessoas mudando a parte ao mesmo tempo não perdem a soma.
    await manager.findOne(Meta, { where: { id }, lock: { mode: "pessimistic_write" } });
    if (valorAlvo === null) await manager.delete(MetaParte, { metaId: id, usuarioId });
    else
      await manager.upsert(MetaParte, { metaId: id, usuarioId, valorAlvo }, [
        "metaId",
        "usuarioId",
      ]);
    await somarPartes(manager, id);
    await auditar(
      { entidade: ENTIDADE, entidadeId: id, acao: "minha_parte", depois: { valorAlvo } },
      manager,
    );
  });
  return paraResposta(await buscar(id));
}

/** Excluir a meta apaga os movimentos dela (é só um controle, não mexe em contas). */
export async function excluir(id: string): Promise<void> {
  const meta = await buscar(id, true);
  await dataSource.transaction(async (manager) => {
    await manager.delete(Meta, { id });
    await auditar(
      {
        entidade: ENTIDADE,
        entidadeId: id,
        acao: "excluir",
        antes: {
          nome: meta.nome,
          valorAlvo: meta.valorAlvo,
          guardado: guardadoDe(meta.movimentos ?? []),
        },
      },
      manager,
    );
  });
}

/** Substitui com quem a caixinha é compartilhada: só usuários ativos, e não o próprio dono. */
export async function compartilhar(id: string, usuarioIds: string[]): Promise<MetaResposta> {
  await buscar(id, true);
  const ativos = await usuarios.outrosAtivos(dono());
  const validos = new Set(ativos.map((u) => u.id));
  if (usuarioIds.some((u) => !validos.has(u))) {
    throw new AppError("Selecione usuários ativos para compartilhar.", 422);
  }
  await dataSource.transaction(async (manager) => {
    await manager.findOne(Meta, { where: { id }, lock: { mode: "pessimistic_write" } });
    await manager.delete(MetaParticipante, { metaId: id });
    const unicos = [...new Set(usuarioIds)];
    if (unicos.length) {
      await manager.insert(
        MetaParticipante,
        unicos.map((usuarioId) => ({ metaId: id, usuarioId })),
      );
    }
    // Quem saiu da caixinha leva a sua parte junto; o alvo é refeito com quem ficou.
    const ficam = [dono(), ...unicos];
    await manager
      .createQueryBuilder()
      .delete()
      .from(MetaParte)
      .where("meta_id = :id AND usuario_id NOT IN (:...ficam)", { id, ficam })
      .execute();
    await somarPartes(manager, id);
    await auditar(
      {
        entidade: ENTIDADE,
        entidadeId: id,
        acao: "compartilhar",
        depois: { participantes: ativos.filter((u) => unicos.includes(u.id)).map((u) => u.nome) },
      },
      manager,
    );
  });
  return paraResposta(await buscar(id));
}

/** Guardar ou retirar: o dono e quem participa da caixinha. */
export async function movimentar(id: string, dados: MovimentoMetaInput): Promise<MetaResposta> {
  const meta = await buscar(id);
  if (dados.tipo === "retirada" && dados.valor > guardadoDe(meta.movimentos ?? [])) {
    throw new AppError("Não dá para retirar mais do que está guardado.", 422);
  }
  await dataSource.transaction(async (manager) => {
    const movimento = {
      tipo: dados.tipo,
      valor: dados.valor,
      data: dados.data,
      observacao: dados.observacao ?? null,
    };
    await manager.insert(MovimentoMeta, { metaId: id, ...movimento });
    await auditar(
      {
        entidade: ENTIDADE,
        entidadeId: id,
        acao: dados.tipo === "aporte" ? "guardar" : "retirar",
        depois: { nome: meta.nome, ...movimento },
      },
      manager,
    );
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
  await dataSource.transaction(async (manager) => {
    await manager.delete(MovimentoMeta, { id: movimentoId });
    const { tipo, valor, data, observacao } = movimento;
    await auditar(
      {
        entidade: ENTIDADE,
        entidadeId: meta.id,
        acao: "excluir_movimento",
        antes: { nome: meta.nome, tipo, valor, data, observacao },
      },
      manager,
    );
  });
  return paraResposta(await buscar(movimento.metaId));
}

/** Para escolher com quem compartilhar. */
export async function pessoasParaCompartilhar() {
  return usuarios.outrosAtivos(dono());
}
