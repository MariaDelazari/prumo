import type { DetalheLog, FiltroLogs, ItemLog, MudancaLog, PaginaLogs } from "@prumo/shared";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import { Auditoria } from "../auditoria/auditoria.entity.ts";
import { descreverAparelho } from "../auth/aparelhos.ts";
import { LINKS, resumir } from "../historico/historico.service.ts";

const POR_PAGINA = 50;
const FUSO = "America/Sao_Paulo";

/** O nome de cada id citado, procurado nas tabelas que têm nome (ou descrição). */
const NOMES_DOS_IDS = [
  "contas",
  "categorias",
  "pessoas",
  "formas_pagamento",
  "instituicoes",
  "grupos_permissao",
  "usuarios",
  "metas",
]
  .map((t) => "SELECT id::text AS id, nome FROM " + t + " WHERE id = ANY($1::uuid[])")
  .concat(
    ["lancamentos", "recorrencias", "transferencias"].map(
      (t) => "SELECT id::text AS id, descricao AS nome FROM " + t + " WHERE id = ANY($1::uuid[])",
    ),
  )
  .join(" UNION ALL ");

/** Campos internos que não dizem nada a quem lê o log. */
const IGNORAR = new Set(["id", "versao", "criadaEm", "atualizadaEm"]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const paraItem = (a: Auditoria): ItemLog => ({
  id: a.id,
  quando: a.criadaEm.toISOString(),
  quem: {
    id: a.usuarioId ?? "",
    nome: a.usuario?.nome ?? "Usuário excluído",
    avatar: a.usuario?.avatar ?? null,
  },
  entidade: a.entidade,
  entidadeId: a.entidadeId,
  acao: a.acao,
  resumo: resumir(a.antes, a.depois),
  ip: a.ip,
});

/** Tudo o que foi feito no Prumo, por todos, do mais recente ao mais antigo. */
export async function listar(filtro: FiltroLogs): Promise<PaginaLogs> {
  const consulta = dataSource
    .createQueryBuilder(Auditoria, "a")
    .leftJoinAndSelect("a.usuario", "u")
    .orderBy("a.criada_em", "DESC")
    .addOrderBy("a.id", "DESC")
    .skip((filtro.pagina - 1) * POR_PAGINA)
    .take(POR_PAGINA);
  // Os dias são os de Brasília: "até 12/12" inclui a noite toda do dia 12.
  if (filtro.de) {
    consulta.andWhere("a.criada_em >= CAST(:de AS date)::timestamp AT TIME ZONE :fuso", {
      de: filtro.de,
      fuso: FUSO,
    });
  }
  if (filtro.ate) {
    consulta.andWhere("a.criada_em < (CAST(:ate AS date) + 1)::timestamp AT TIME ZONE :fuso", {
      ate: filtro.ate,
      fuso: FUSO,
    });
  }
  if (filtro.usuarioId) consulta.andWhere("a.usuario_id = :usuarioId", filtro);
  if (filtro.entidade) consulta.andWhere("a.entidade = :entidade", filtro);
  if (filtro.acao) consulta.andWhere("a.acao = :acao", filtro);
  if (filtro.busca) {
    // A busca procura no nome de quem fez, no IP e em tudo o que foi gravado.
    const termo = `%${filtro.busca.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    consulta.andWhere(
      "(u.nome ILIKE :termo OR a.ip ILIKE :termo OR a.antes::text ILIKE :termo OR a.depois::text ILIKE :termo)",
      { termo },
    );
  }

  const [[linhas, total], usuarios] = await Promise.all([
    consulta.getManyAndCount(),
    dataSource.query<{ id: string; nome: string }[]>(
      "SELECT u.id, u.nome FROM usuarios u " +
        "WHERE EXISTS (SELECT 1 FROM auditoria a WHERE a.usuario_id = u.id) ORDER BY u.nome",
    ),
  ]);
  return { itens: linhas.map(paraItem), total, porPagina: POR_PAGINA, usuarios };
}

/** Campo a campo: ao editar, só o que mudou; ao criar ou excluir, tudo o que havia. */
export function mudancas(antes: object | null, depois: object | null): MudancaLog[] {
  const a = (antes ?? {}) as Record<string, unknown>;
  const d = (depois ?? {}) as Record<string, unknown>;
  const campos = [...new Set([...Object.keys(a), ...Object.keys(d)])].filter(
    (c) => !IGNORAR.has(c),
  );
  const vazio = (v: unknown) => v === null || v === undefined || v === "";
  return campos
    .filter((c) =>
      antes && depois
        ? JSON.stringify(a[c]) !== JSON.stringify(d[c])
        : // Ao criar ou excluir, o que estava em branco não interessa.
          !vazio(a[c]) || !vazio(d[c]),
    )
    .map((campo) => ({ campo, antes: legivel(campo, a[campo]), depois: legivel(campo, d[campo]) }));
}

/** O navegador gravado ("Mozilla/5.0 ...") vira "Chrome no Linux". */
const legivel = (campo: string, valor: unknown) =>
  campo === "aparelho" && typeof valor === "string" ? descreverAparelho(valor) : (valor ?? null);

/** Os ids citados (no primeiro nível ou dentro de listas, como as parcelas). */
function idsCitados(valores: unknown[]): string[] {
  const ids = new Set<string>();
  const olhar = (v: unknown, fundo: number) => {
    if (typeof v === "string" && UUID.test(v)) ids.add(v);
    else if (fundo < 2 && Array.isArray(v)) v.forEach((x) => olhar(x, fundo + 1));
    else if (fundo < 2 && v && typeof v === "object") {
      Object.values(v).forEach((x) => olhar(x, fundo + 1));
    }
  };
  valores.forEach((v) => olhar(v, 0));
  return [...ids];
}

async function nomesDos(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const linhas = await dataSource.query<{ id: string; nome: string }[]>(NOMES_DOS_IDS, [ids]);
  return Object.fromEntries(linhas.map((l) => [l.id, l.nome]));
}

/** Onde abrir o registro; subcategoria (categoria com mãe) tem a tela dela. */
function linkDo(a: Auditoria): string | null {
  const dados = { ...(a.antes ?? {}), ...(a.depois ?? {}) } as Record<string, unknown>;
  if (a.entidade === "categoria" && dados.paiId) {
    return `/configuracoes/subcategorias/${a.entidadeId}`;
  }
  return LINKS[a.entidade]?.(a.entidadeId) ?? null;
}

export async function detalhe(id: string): Promise<DetalheLog> {
  const a = await dataSource.manager.findOne(Auditoria, {
    where: { id },
    relations: { usuario: true },
  });
  if (!a) throw new AppError("Registro não encontrado.", 404);
  const lista = mudancas(a.antes, a.depois);
  return {
    ...paraItem(a),
    email: a.usuario?.email ?? "",
    requestId: a.requestId,
    link: linkDo(a),
    mudancas: lista,
    nomes: await nomesDos(idsCitados(lista.flatMap((m) => [m.antes, m.depois]))),
  };
}
