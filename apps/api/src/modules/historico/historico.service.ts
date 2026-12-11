import type { ItemHistorico, Permissoes } from "@prumo/shared";
import { pode } from "@prumo/shared";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { Auditoria } from "../auditoria/auditoria.entity.ts";

const POR_PAGINA = 50;

/** Tela onde ver o registro alterado. */
const LINKS: Record<string, (id: string) => string> = {
  lancamento: (id) => `/lancamentos/${id}`,
  transferencia: (id) => `/lancamentos/transferencias/${id}`,
  ajuste: (id) => `/lancamentos/ajustes/${id}`,
  fatura: (id) => `/lancamentos/faturas/${id}`,
  recorrencia: (id) => `/lancamentos/recorrencias/${id}`,
  usuario: () => "/configuracoes/usuarios",
  grupo_permissao: (id) => `/configuracoes/usuarios/grupos/${id}`,
};

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Uma linha legível a partir do que foi gravado: o nome ou a descrição, e o valor. */
function resumir(antes: object | null, depois: object | null): string {
  const dados = { ...(antes ?? {}), ...(depois ?? {}) } as Record<string, unknown>;
  const nome = [dados.descricao, dados.nome, dados.justificativa].find(
    (v): v is string => typeof v === "string" && v.length > 0,
  );
  const valor = [dados.valor, dados.valorTotal].find((v): v is number => typeof v === "number");
  const motivo = typeof dados.motivoAnulacao === "string" ? dados.motivoAnulacao : null;
  return [nome, valor !== undefined && reais(valor), motivo && `motivo: ${motivo}`]
    .filter(Boolean)
    .join(" · ");
}

/**
 * O que foi feito, do mais recente para o mais antigo. Cada um vê o que fez; quem gerencia
 * usuários vê também as mudanças em usuários e grupos feitas por outros.
 */
export async function listar(
  permissoes: Permissoes,
  filtro: { entidade?: string; entidadeId?: string; pagina: number },
): Promise<{ itens: ItemHistorico[]; temMais: boolean }> {
  const consulta = dataSource
    .createQueryBuilder(Auditoria, "a")
    .innerJoinAndSelect("a.usuario", "u")
    .orderBy("a.criada_em", "DESC")
    .addOrderBy("a.id", "DESC")
    .offset((filtro.pagina - 1) * POR_PAGINA)
    .limit(POR_PAGINA + 1);
  if (pode(permissoes, "usuarios")) {
    consulta.where("(a.usuario_id = :eu OR a.entidade IN ('usuario', 'grupo_permissao'))", {
      eu: dono(),
    });
  } else {
    consulta.where("a.usuario_id = :eu", { eu: dono() });
  }
  if (filtro.entidade) consulta.andWhere("a.entidade = :entidade", { entidade: filtro.entidade });
  if (filtro.entidadeId) {
    consulta.andWhere("a.entidade_id = :entidadeId", { entidadeId: filtro.entidadeId });
  }
  const linhas = await consulta.getMany();
  return {
    temMais: linhas.length > POR_PAGINA,
    itens: linhas.slice(0, POR_PAGINA).map((a) => ({
      id: a.id,
      quando: a.criadaEm.toISOString(),
      quem: { id: a.usuarioId, nome: a.usuario?.nome ?? "" },
      entidade: a.entidade,
      entidadeId: a.entidadeId,
      acao: a.acao,
      resumo: resumir(a.antes, a.depois),
      link: LINKS[a.entidade]?.(a.entidadeId) ?? null,
    })),
  };
}
