import { type EntityManager, In, IsNull } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { lerBigint } from "../../database/tipos-pg.ts";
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

/** Para o lançamento saber de qual parcela é a baixa antes de travar as linhas certas. */
export async function buscar(manager: EntityManager, id: string): Promise<Movimentacao> {
  const movimentacao = await manager.findOneBy(Movimentacao, { id });
  if (!movimentacao) throw new AppError("Pagamento não encontrado.", 404);
  return movimentacao;
}

/** Estorno: não apaga, marca como anulada (sai dos saldos e continua no histórico). */
export async function anular(manager: EntityManager, id: string, motivo: string) {
  const movimentacao = await manager.findOne(Movimentacao, {
    where: { id },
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
    .where({ anuladaEm: IsNull() })
    .groupBy("m.conta_id")
    .getRawMany<{ contaId: string; saldo: string }>();
  return new Map(linhas.map((l) => [l.contaId, lerBigint(l.saldo)]));
}
