import type { ItemHistorico } from "@prumo/shared";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { Auditoria } from "../auditoria/auditoria.entity.ts";

const POR_PAGINA = 50;

/** Tela onde ver o registro alterado. */
export const LINKS: Record<string, (id: string) => string> = {
  lancamento: (id) => `/lancamentos/${id}`,
  transferencia: (id) => `/lancamentos/transferencias/${id}`,
  ajuste: (id) => `/lancamentos/ajustes/${id}`,
  fatura: (id) => `/lancamentos/faturas/${id}`,
  recorrencia: (id) => `/lancamentos/recorrencias/${id}`,
  usuario: () => "/configuracoes/usuarios",
  grupo_permissao: (id) => `/configuracoes/usuarios/grupos/${id}`,
  conta: (id) => `/configuracoes/contas/${id}`,
  categoria: (id) => `/configuracoes/categorias/${id}`,
  forma_pagamento: (id) => `/configuracoes/formas-pagamento/${id}`,
  instituicao: (id) => `/configuracoes/instituicoes/${id}`,
  pessoa: (id) => `/pessoas/${id}`,
  meta: (id) => `/metas/${id}`,
  orcamento: () => "/orcamento",
};

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Uma linha legível a partir do que foi gravado: o nome ou a descrição, e o valor. */
export function resumir(antes: object | null, depois: object | null): string {
  const dados = { ...(antes ?? {}), ...(depois ?? {}) } as Record<string, unknown>;
  const nome = [dados.descricao, dados.nome, dados.justificativa].find(
    (v): v is string => typeof v === "string" && v.length > 0,
  );
  const valor = [dados.valor, dados.valorTotal].find((v): v is number => typeof v === "number");
  const motivo = [dados.motivoAnulacao, dados.motivo].find(
    (v): v is string => typeof v === "string" && v.length > 0,
  );
  const mes =
    typeof dados.mes === "string" ? `mês ${dados.mes.split("-").reverse().join("/")}` : null;
  return [nome, mes, valor !== undefined && reais(valor), motivo && `motivo: ${motivo}`]
    .filter(Boolean)
    .join(" · ");
}

/** O que foi feito num registro (ex.: na tela do lançamento), do mais recente ao mais antigo. */
export async function listar(filtro: {
  entidade: string;
  entidadeId: string;
  pagina: number;
}): Promise<{ itens: ItemHistorico[]; temMais: boolean }> {
  const linhas = await dataSource
    .createQueryBuilder(Auditoria, "a")
    .leftJoinAndSelect("a.usuario", "u")
    .where("a.usuario_id = :eu AND a.entidade = :entidade AND a.entidade_id = :entidadeId", {
      eu: dono(),
      ...filtro,
    })
    .orderBy("a.criada_em", "DESC")
    .addOrderBy("a.id", "DESC")
    .offset((filtro.pagina - 1) * POR_PAGINA)
    .limit(POR_PAGINA + 1)
    .getMany();
  return {
    temMais: linhas.length > POR_PAGINA,
    itens: linhas.slice(0, POR_PAGINA).map((a) => ({
      id: a.id,
      quando: a.criadaEm.toISOString(),
      quem: { id: a.usuarioId ?? "", nome: a.usuario?.nome ?? "Usuário excluído" },
      entidade: a.entidade,
      entidadeId: a.entidadeId,
      acao: a.acao,
      resumo: resumir(a.antes, a.depois),
      link: LINKS[a.entidade]?.(a.entidadeId) ?? null,
    })),
  };
}
