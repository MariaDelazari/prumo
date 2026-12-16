import {
  limiteDeGeracao,
  ocorrencias,
  type RecorrenciaDados,
  type RecorrenciaEdicaoDados,
  type Recorrencia as RecorrenciaResposta,
  somarMeses,
} from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { comoUsuario, dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as categorias from "../categorias/categorias.service.ts";
import { Parcela } from "../lancamentos/parcela.entity.ts";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";
import * as pessoas from "../pessoas/pessoas.service.ts";
import { Recorrencia } from "./recorrencia.entity.ts";
import { hoje } from "../../shared/datas.ts";

const ENTIDADE = "recorrencia";
/** Trava do banco que impede duas gerações ao mesmo tempo (ex.: dois processos da API). */
const TRAVA_GERACAO = 7_340_001;

function paraResposta(r: Recorrencia, proxima: string | null): RecorrenciaResposta {
  const { id, natureza, descricao, categoriaId, pessoaId, classificacao, observacao, valor } = r;
  const { frequencia, dia, intervalo, mes, inicio, fim, ativa } = r;
  return {
    id,
    natureza,
    descricao,
    categoriaId,
    pessoaId,
    classificacao,
    observacao,
    valor,
    frequencia,
    dia,
    intervalo,
    mes,
    inicio,
    fim,
    ativa,
    proxima,
  };
}

/** Próximo vencimento em aberto de cada recorrência. */
async function proximas(manager: EntityManager, ids?: string[]): Promise<Map<string, string>> {
  const consulta = manager
    .createQueryBuilder(Parcela, "p")
    .innerJoin("p.lancamento", "l")
    .select("l.recorrencia_id", "recorrenciaId")
    .addSelect("MIN(p.vencimento)::text", "proxima")
    .where("l.recorrencia_id IS NOT NULL AND p.cancelada_em IS NULL AND p.valor_pago < p.valor")
    .groupBy("l.recorrencia_id");
  if (ids) consulta.andWhere("l.recorrencia_id IN (:...ids)", { ids });
  else consulta.andWhere("l.usuario_id = :dono", { dono: dono() });
  const linhas = await consulta.getRawMany<{ recorrenciaId: string; proxima: string }>();
  return new Map(linhas.map((l) => [l.recorrenciaId, l.proxima]));
}

async function montar(manager: EntityManager, regra: Recorrencia): Promise<RecorrenciaResposta> {
  return paraResposta(regra, (await proximas(manager, [regra.id])).get(regra.id) ?? null);
}

/**
 * Cria as ocorrências que faltam até alguns meses à frente. Só tenta as datas depois da
 * última já criada; ainda assim, o índice único garante que nada se repete.
 */
async function gerar(manager: EntityManager, regra: Recorrencia): Promise<string[]> {
  if (!regra.ativa) return [];
  const existente = await lancamentos.ultimaOcorrencia(manager, regra.id);
  // A maior das duas: a última que existe ou até onde já gerou (se a última foi excluída).
  const ultima = [existente, regra.geradaAte]
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
  const datas = ocorrencias(regra, limiteDeGeracao(hoje())).filter(
    (data) => !ultima || data > ultima,
  );
  const geradas: string[] = [];
  for (const data of datas) {
    if (await lancamentos.gerarOcorrencia(manager, regra, data)) geradas.push(data);
  }
  const ate = geradas.at(-1);
  if (ate) await manager.update(Recorrencia, regra.id, { geradaAte: ate });
  return geradas;
}

export async function listar(): Promise<RecorrenciaResposta[]> {
  const regras = await dataSource.manager.find(Recorrencia, {
    where: { usuarioId: dono() },
    order: { descricao: "ASC" },
  });
  const proxima = await proximas(dataSource.manager);
  return regras.map((r) => paraResposta(r, proxima.get(r.id) ?? null));
}

export async function detalhar(id: string): Promise<RecorrenciaResposta> {
  const regra = await dataSource.manager.findOneBy(Recorrencia, { id, usuarioId: dono() });
  if (!regra) throw new AppError("Recorrência não encontrada.", 404);
  return montar(dataSource.manager, regra);
}

export async function criar(
  manager: EntityManager,
  contexto: Contexto,
  dados: RecorrenciaDados,
): Promise<RecorrenciaResposta> {
  await categorias.garantirParaLancamento(dados.categoriaId, dados.natureza);
  if (dados.pessoaId) await pessoas.garantirAtiva(dados.pessoaId);
  // Um início muito antigo criaria de uma vez dezenas de lançamentos já vencidos.
  if (dados.inicio < somarMeses(hoje(), -12)) {
    throw new AppError("O início pode ser no máximo 1 ano atrás.", 422);
  }

  const regra = await manager.save(manager.create(Recorrencia, { ...dados, ativa: true }));
  const geradas = await gerar(manager, regra);
  const resposta = await montar(manager, regra);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: regra.id,
    acao: "criar",
    depois: { ...resposta, geradas },
  });
  return resposta;
}

/**
 * A mudança vale daqui em diante: as próximas ocorrências que ninguém alterou recebem os
 * novos dados; as que passam do novo fim (e não foram pagas) são canceladas.
 */
export async function atualizar(
  contexto: Contexto,
  id: string,
  dados: RecorrenciaEdicaoDados,
): Promise<RecorrenciaResposta> {
  return dataSource.transaction(async (manager) => {
    const regra = await manager.findOne(Recorrencia, {
      where: { id, usuarioId: dono() },
      lock: { mode: "pessimistic_write" },
    });
    if (!regra) throw new AppError("Recorrência não encontrada.", 404);
    await categorias.garantirParaLancamento(dados.categoriaId, regra.natureza, regra.categoriaId);
    if (dados.pessoaId && dados.pessoaId !== regra.pessoaId) {
      await pessoas.garantirAtiva(dados.pessoaId);
    }
    if (dados.fim && dados.fim < regra.inicio) {
      throw new AppError("O fim não pode ser antes do início.", 422);
    }

    const antes = await montar(manager, regra);
    manager.merge(Recorrencia, regra, dados);
    const salva = await manager.save(regra);
    const atualizadas = await lancamentos.atualizarOcorrencias(manager, salva, hoje());
    const canceladas = salva.fim
      ? await lancamentos.cancelarOcorrenciasDepois(
          manager,
          id,
          salva.fim,
          "Recorrência encerrada antes desta data.",
        )
      : 0;
    const geradas = await gerar(manager, salva);

    const depois = await montar(manager, salva);
    await auditoria.registrar(manager, contexto, {
      entidade: ENTIDADE,
      entidadeId: id,
      acao: "editar",
      antes,
      depois: { ...depois, atualizadas, canceladas, geradas },
    });
    return depois;
  });
}

/**
 * Gera o que falta de todas as recorrências ativas. Roda quando a API liga e de tempos em
 * tempos. Se outra geração estiver rodando, não faz nada (devolve null).
 */
export async function gerarTodas(): Promise<number | null> {
  return dataSource.transaction(async (manager) => {
    const [{ livre }] = await manager.query("SELECT pg_try_advisory_xact_lock($1) AS livre", [
      TRAVA_GERACAO,
    ]);
    if (!livre) return null;
    let total = 0;
    for (const regra of await manager.findBy(Recorrencia, { ativa: true })) {
      // Cada regra gera como o dono dela: os lançamentos ficam com ele.
      total += (await comoUsuario(regra.usuarioId, () => gerar(manager, regra))).length;
    }
    return total;
  });
}
