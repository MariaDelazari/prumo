import { type EntityManager, In, IsNull } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { lerBigint } from "../../database/tipos-pg.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import { type Direcao, Movimentacao } from "./movimentacao.entity.ts";

interface NovaBaixa {
  parcelaId: string;
  contaId: string;
  formaPagamentoId: string | null;
  data: string;
  valor: number;
  direcao: Direcao;
}

export async function registrarBaixa(manager: EntityManager, baixa: NovaBaixa) {
  return manager.save(manager.create(Movimentacao, { ...baixa, origem: "baixa" }));
}

/** Saída da origem e entrada no destino, na transação de quem chamou. */
export async function registrarTransferencia(
  manager: EntityManager,
  t: { id: string; contaOrigemId: string; contaDestinoId: string; data: string; valor: number },
) {
  const comum = {
    origem: "transferencia" as const,
    transferenciaId: t.id,
    data: t.data,
    valor: t.valor,
  };
  await manager.save([
    manager.create(Movimentacao, { ...comum, contaId: t.contaOrigemId, direcao: "saida" }),
    manager.create(Movimentacao, { ...comum, contaId: t.contaDestinoId, direcao: "entrada" }),
  ]);
}

/** Estorno da transferência: as duas pontas saem dos saldos juntas. */
export async function anularTransferencia(
  manager: EntityManager,
  transferenciaId: string,
  motivo: string,
) {
  await manager.update(
    Movimentacao,
    { transferenciaId, anuladaEm: IsNull() },
    { anuladaEm: new Date(), motivoAnulacao: motivo },
  );
}

/** Ajuste de saldo: entrada ou saída da diferença, com a justificativa. */
export async function registrarAjuste(
  manager: EntityManager,
  ajuste: { contaId: string; data: string; direcao: Direcao; valor: number; justificativa: string },
) {
  return manager.save(manager.create(Movimentacao, { ...ajuste, origem: "ajuste" }));
}

export async function buscarAjuste(manager: EntityManager, id: string, travar = false) {
  const ajuste = await manager.findOne(Movimentacao, {
    where: { id, origem: "ajuste", usuarioId: dono() },
    ...(travar && { lock: { mode: "pessimistic_write" as const } }),
  });
  if (!ajuste) throw new AppError("Ajuste não encontrado.", 404);
  return ajuste;
}

export async function listarAjustes(filtro: { de?: string; ate?: string }) {
  const consulta = dataSource
    .createQueryBuilder(Movimentacao, "m")
    .where("m.origem = 'ajuste' AND m.usuario_id = :dono", { dono: dono() })
    .orderBy("m.data", "ASC")
    .addOrderBy("m.criada_em", "ASC")
    .limit(2000);
  if (filtro.de) consulta.andWhere("m.data >= :de", { de: filtro.de });
  if (filtro.ate) consulta.andWhere("m.data <= :ate", { ate: filtro.ate });
  return consulta.getMany();
}

/** Entradas menos saídas não anuladas de uma conta até a data (inclusive). */
export async function somaAte(manager: EntityManager, contaId: string, data: string) {
  const linha = await manager
    .createQueryBuilder(Movimentacao, "m")
    .select(
      "COALESCE(SUM(CASE WHEN m.direcao = 'entrada' THEN m.valor ELSE -m.valor END), 0)",
      "saldo",
    )
    .where("m.conta_id = :contaId AND m.data <= :data AND m.anulada_em IS NULL", { contaId, data })
    .getRawOne<{ saldo: string }>();
  return lerBigint(linha?.saldo ?? "0");
}

/** Empréstimo: o dinheiro que sai (emprestei) ou entra (peguei) quando ele é feito. */
export async function registrarEmprestimo(
  manager: EntityManager,
  emprestimo: {
    lancamentoId: string;
    contaId: string;
    formaPagamentoId: string | null;
    data: string;
    valor: number;
    direcao: Direcao;
  },
) {
  return manager.save(manager.create(Movimentacao, { ...emprestimo, origem: "emprestimo" }));
}

export async function doEmprestimo(manager: EntityManager, lancamentoId: string) {
  return manager.findOneBy(Movimentacao, { lancamentoId, origem: "emprestimo" });
}

/** Cancelar o empréstimo desfaz o dinheiro que saiu ou entrou quando ele foi feito. */
export async function anularDoEmprestimo(
  manager: EntityManager,
  lancamentoId: string,
  motivo: string,
) {
  await manager.update(
    Movimentacao,
    { lancamentoId, origem: "emprestimo", anuladaEm: IsNull() },
    { anuladaEm: new Date(), motivoAnulacao: motivo },
  );
}

/** Pagamento (total ou parcial) de uma fatura de cartão: saída da conta. */
export async function registrarPagamentoFatura(
  manager: EntityManager,
  pagamento: { faturaId: string; contaId: string; data: string; valor: number },
) {
  return manager.save(
    manager.create(Movimentacao, { ...pagamento, origem: "fatura", direcao: "saida" }),
  );
}

/** Pagamentos das faturas, inclusive os estornados (para o histórico). */
export async function pagamentosDeFaturas(manager: EntityManager, faturaIds: string[]) {
  if (faturaIds.length === 0) return [];
  return manager.find(Movimentacao, {
    where: { faturaId: In(faturaIds), origem: "fatura" },
    order: { data: "ASC", criadaEm: "ASC" },
  });
}

export async function buscarPagamentoFatura(manager: EntityManager, id: string) {
  const pagamento = await manager.findOneBy(Movimentacao, {
    id,
    origem: "fatura",
    usuarioId: dono(),
  });
  if (!pagamento) throw new AppError("Pagamento não encontrado.", 404);
  return pagamento;
}

/** Para o lançamento saber de qual parcela é a baixa antes de travar as linhas certas. */
export async function buscar(manager: EntityManager, id: string): Promise<Movimentacao> {
  const movimentacao = await manager.findOneBy(Movimentacao, { id, usuarioId: dono() });
  if (!movimentacao) throw new AppError("Pagamento não encontrado.", 404);
  return movimentacao;
}

/** Estorno: não apaga, marca como anulada (sai dos saldos e continua no histórico). */
export async function anular(manager: EntityManager, id: string, motivo: string) {
  const movimentacao = await manager.findOne(Movimentacao, {
    where: { id, usuarioId: dono() },
    lock: { mode: "pessimistic_write" },
  });
  if (!movimentacao) throw new AppError("Pagamento não encontrado.", 404);
  if (movimentacao.anuladaEm) throw new AppError("Este pagamento já foi estornado.", 422);
  movimentacao.anuladaEm = new Date();
  movimentacao.motivoAnulacao = motivo;
  return manager.save(movimentacao);
}

/** Soma das baixas não anuladas de uma parcela: é o que vira o `valor_pago` dela. */
export async function totalDaParcela(manager: EntityManager, parcelaId: string): Promise<number> {
  const linha = await manager
    .createQueryBuilder(Movimentacao, "m")
    .select("COALESCE(SUM(m.valor), 0)", "total")
    .where("m.parcela_id = :parcelaId AND m.anulada_em IS NULL", { parcelaId })
    .getRawOne<{ total: string }>();
  return lerBigint(linha?.total ?? "0");
}

export async function dasParcelas(manager: EntityManager, parcelaIds: string[]) {
  if (parcelaIds.length === 0) return [];
  return manager.find(Movimentacao, {
    where: { parcelaId: In(parcelaIds) },
    order: { data: "ASC", criadaEm: "ASC" },
  });
}

/** Entradas menos saídas não anuladas de cada conta (sem o saldo inicial). */
export async function saldosPorConta(): Promise<Map<string, number>> {
  const linhas = await dataSource
    .createQueryBuilder(Movimentacao, "m")
    .select("m.conta_id", "contaId")
    .addSelect("SUM(CASE WHEN m.direcao = 'entrada' THEN m.valor ELSE -m.valor END)", "saldo")
    .where({ anuladaEm: IsNull(), usuarioId: dono() })
    .groupBy("m.conta_id")
    .getRawMany<{ contaId: string; saldo: string }>();
  return new Map(linhas.map((l) => [l.contaId, lerBigint(l.saldo)]));
}

/** Identificadores do extrato já importados numa conta. */
export async function idsExternos(manager: EntityManager, contaId: string, ids: string[]) {
  if (ids.length === 0) return new Set<string>();
  const linhas = await manager.find(Movimentacao, {
    where: { contaId, idExterno: In(ids) },
    select: { idExterno: true },
  });
  return new Set(linhas.map((m) => m.idExterno as string));
}

/**
 * Movimentos da conta que podem ser a mesma transação do extrato: mesmo valor e direção,
 * até 3 dias de diferença, ainda sem identificador do banco e não estornados.
 */
export async function candidatosDoExtrato(
  manager: EntityManager,
  contaId: string,
  de: string,
  ate: string,
) {
  return manager
    .createQueryBuilder(Movimentacao, "m")
    .where("m.conta_id = :contaId AND m.id_externo IS NULL AND m.anulada_em IS NULL", { contaId })
    .andWhere("m.data BETWEEN (CAST(:de AS date) - 3) AND (CAST(:ate AS date) + 3)", { de, ate })
    .getMany();
}

/** Marca o movimento como vindo do extrato (a transação não entra de novo). */
export async function marcarDoExtrato(manager: EntityManager, id: string, idExterno: string) {
  await manager.update(Movimentacao, { id }, { idExterno });
}
