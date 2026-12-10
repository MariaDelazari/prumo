import type { EntityManager } from "typeorm";
import { Fatura } from "./fatura.entity.ts";

/** Fatura do cartão naquele mês; criada na primeira compra que cai nela. */
export async function garantirFatura(
  manager: EntityManager,
  cartaoId: string,
  datas: { competencia: string; fechamento: string; vencimento: string },
): Promise<string> {
  await manager
    .createQueryBuilder()
    .insert()
    .into(Fatura)
    .values({ cartaoId, ...datas })
    .orIgnore()
    .execute();
  const fatura = await manager.findOneByOrFail(Fatura, {
    cartaoId,
    competencia: datas.competencia,
  });
  return fatura.id;
}
