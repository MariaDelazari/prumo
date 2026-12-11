import type {
  FiltroTransferencias,
  TransferenciaDados,
  Transferencia as TransferenciaResposta,
} from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as contas from "../contas/contas.service.ts";
import * as movimentacoes from "../movimentacoes/movimentacoes.service.ts";
import { Transferencia } from "./transferencia.entity.ts";

const ENTIDADE = "transferencia";

function paraResposta(t: Transferencia): TransferenciaResposta {
  const { id, contaOrigemId, contaDestinoId, data, valor, descricao, motivoAnulacao } = t;
  return {
    id,
    contaOrigemId,
    contaDestinoId,
    data,
    valor,
    descricao,
    motivoAnulacao,
    anuladaEm: t.anuladaEm?.toISOString() ?? null,
  };
}

async function travar(manager: EntityManager, id: string): Promise<Transferencia> {
  const transferencia = await manager.findOne(Transferencia, {
    where: { id, usuarioId: dono() },
    lock: { mode: "pessimistic_write" },
  });
  if (!transferencia) throw new AppError("Transferência não encontrada.", 404);
  return transferencia;
}

export async function listar(filtro: FiltroTransferencias): Promise<TransferenciaResposta[]> {
  const consulta = dataSource
    .getRepository(Transferencia)
    .createQueryBuilder("t")
    .where("t.usuario_id = :dono", { dono: dono() })
    .orderBy("t.data", "ASC")
    .addOrderBy("t.criada_em", "ASC")
    .limit(2000);
  if (filtro.de) consulta.andWhere("t.data >= :de", { de: filtro.de });
  if (filtro.ate) consulta.andWhere("t.data <= :ate", { ate: filtro.ate });
  return (await consulta.getMany()).map(paraResposta);
}

export async function detalhar(id: string): Promise<TransferenciaResposta> {
  const transferencia = await dataSource.manager.findOneBy(Transferencia, {
    id,
    usuarioId: dono(),
  });
  if (!transferencia) throw new AppError("Transferência não encontrada.", 404);
  return paraResposta(transferencia);
}

export async function criar(
  manager: EntityManager,
  contexto: Contexto,
  dados: TransferenciaDados,
): Promise<TransferenciaResposta> {
  for (const contaId of [dados.contaOrigemId, dados.contaDestinoId]) {
    const conta = await contas.garantirAtiva(contaId);
    // Antes do saldo inicial, o valor já estaria dentro dele: contaria duas vezes.
    if (dados.data < conta.dataSaldoInicial) {
      throw new AppError("A data é anterior ao saldo inicial de uma das contas.", 422);
    }
  }
  const transferencia = await manager.save(manager.create(Transferencia, dados));
  await movimentacoes.registrarTransferencia(manager, transferencia);

  const resposta = paraResposta(transferencia);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: transferencia.id,
    acao: "criar",
    depois: resposta,
  });
  return resposta;
}

/** Só a descrição muda; contas, valor e data se corrigem estornando e refazendo. */
export async function atualizar(
  contexto: Contexto,
  id: string,
  descricao: string | null,
): Promise<TransferenciaResposta> {
  return dataSource.transaction(async (manager) => {
    const transferencia = await travar(manager, id);
    const antes = paraResposta(transferencia);
    transferencia.descricao = descricao;
    const depois = paraResposta(await manager.save(transferencia));
    await auditoria.registrar(manager, contexto, {
      entidade: ENTIDADE,
      entidadeId: id,
      acao: "editar",
      antes,
      depois,
    });
    return depois;
  });
}

export async function estornar(
  manager: EntityManager,
  contexto: Contexto,
  id: string,
  motivo: string,
): Promise<TransferenciaResposta> {
  const transferencia = await travar(manager, id);
  if (transferencia.anuladaEm) throw new AppError("Esta transferência já foi estornada.", 422);

  transferencia.anuladaEm = new Date();
  transferencia.motivoAnulacao = motivo;
  await manager.save(transferencia);
  await movimentacoes.anularTransferencia(manager, id, motivo);

  const resposta = paraResposta(transferencia);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: id,
    acao: "estornar",
    depois: { motivo },
  });
  return resposta;
}
