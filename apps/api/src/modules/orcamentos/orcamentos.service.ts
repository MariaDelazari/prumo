import type { ItemOrcamento, OrcamentoInput } from "@prumo/shared";
import { In, IsNull } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import { Categoria } from "../categorias/categoria.entity.ts";
import { Orcamento } from "./orcamento.entity.ts";

export async function doMes(mes: string): Promise<ItemOrcamento[]> {
  const linhas = await dataSource.manager.find(Orcamento, {
    where: { competencia: `${mes}-01`, usuarioId: dono() },
  });
  return linhas.map(({ categoriaId, limite }) => ({ categoriaId, limite }));
}

/** Substitui o orçamento do mês inteiro (o que não vier, sai). */
export async function salvar(mes: string, dados: OrcamentoInput): Promise<ItemOrcamento[]> {
  const ids = dados.itens.map((i) => i.categoriaId);
  if (new Set(ids).size !== ids.length) {
    throw new AppError("Cada categoria aparece uma vez só no orçamento.", 422);
  }
  return dataSource.transaction(async (manager) => {
    if (ids.length) {
      const validas = await manager.countBy(Categoria, {
        id: In(ids),
        usuarioId: dono(),
        tipo: "despesa",
        paiId: IsNull(),
      });
      if (validas !== ids.length) {
        throw new AppError("O orçamento é só para categorias principais de despesa.", 422);
      }
    }
    const competencia = `${mes}-01`;
    await manager.delete(Orcamento, { competencia, usuarioId: dono() });
    if (dados.itens.length) {
      await manager.insert(
        Orcamento,
        dados.itens.map((i) => ({ ...i, competencia })),
      );
    }
    return dados.itens;
  });
}
