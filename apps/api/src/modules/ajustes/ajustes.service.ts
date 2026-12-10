import type { AjusteDados, Ajuste as AjusteResposta, FiltroAjustes } from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as contas from "../contas/contas.service.ts";
import type { Movimentacao } from "../movimentacoes/movimentacao.entity.ts";
import * as movimentacoes from "../movimentacoes/movimentacoes.service.ts";

const ENTIDADE = "ajuste";

function paraResposta(m: Movimentacao): AjusteResposta {
  const { id, contaId, data, direcao, valor, motivoAnulacao } = m;
  return {
    id,
    contaId,
    data,
    direcao,
    valor,
    justificativa: m.justificativa ?? "",
    motivoAnulacao,
    anuladaEm: m.anuladaEm?.toISOString() ?? null,
  };
}

export async function listar(filtro: FiltroAjustes): Promise<AjusteResposta[]> {
  return (await movimentacoes.listarAjustes(filtro)).map(paraResposta);
}

export async function detalhar(id: string): Promise<AjusteResposta> {
  return paraResposta(await movimentacoes.buscarAjuste(dataSource.manager, id));
}

/** Lança a diferença entre o saldo real informado e o saldo do Prumo naquela data. */
export async function criar(
  manager: EntityManager,
  contexto: Contexto,
  dados: AjusteDados,
): Promise<AjusteResposta> {
  await contas.garantirAtiva(dados.contaId);
  const saldoPrumo = await contas.saldoEm(dados.contaId, dados.data, manager, true);
  const diferenca = dados.saldoReal - saldoPrumo;
  if (diferenca === 0) throw new AppError("O saldo da conta já está certo nessa data.", 422);

  const ajuste = await movimentacoes.registrarAjuste(manager, {
    contaId: dados.contaId,
    data: dados.data,
    direcao: diferenca > 0 ? "entrada" : "saida",
    valor: Math.abs(diferenca),
    justificativa: dados.justificativa,
  });

  const resposta = paraResposta(ajuste);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: ajuste.id,
    acao: "criar",
    depois: { ...resposta, saldoPrumo, saldoReal: dados.saldoReal },
  });
  return resposta;
}

/** Só a justificativa muda; conta, data e valor se corrigem estornando e refazendo. */
export async function atualizar(
  contexto: Contexto,
  id: string,
  justificativa: string,
): Promise<AjusteResposta> {
  return dataSource.transaction(async (manager) => {
    const ajuste = await movimentacoes.buscarAjuste(manager, id, true);
    const antes = paraResposta(ajuste);
    ajuste.justificativa = justificativa;
    const depois = paraResposta(await manager.save(ajuste));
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
): Promise<AjusteResposta> {
  const ajuste = await movimentacoes.buscarAjuste(manager, id, true);
  if (ajuste.anuladaEm) throw new AppError("Este ajuste já foi estornado.", 422);
  ajuste.anuladaEm = new Date();
  ajuste.motivoAnulacao = motivo;
  const resposta = paraResposta(await manager.save(ajuste));
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: id,
    acao: "estornar",
    depois: { motivo },
  });
  return resposta;
}
