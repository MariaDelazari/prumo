import type {
  Grupo,
  GrupoInput,
  Usuario as UsuarioResposta,
  UsuarioEdicaoInput,
  UsuarioInput,
  UsuarioResumo,
  UsuarioSessao,
} from "@prumo/shared";
import { type EntityManager, ILike, Not } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import { derrubarSessoes, exigirSenhaValida } from "../auth/auth.service.ts";
import { hashSenha } from "../auth/senha.ts";
import { Usuario } from "../auth/usuario.entity.ts";
import { criarCategoriasPadrao } from "../categorias/padrao.ts";
import { GrupoPermissao } from "./grupo.entity.ts";

const paraResposta = (u: Usuario): UsuarioResposta => ({
  id: u.id,
  nome: u.nome,
  apelido: u.apelido,
  telefone: u.telefone,
  nascimento: u.nascimento,
  endereco: u.endereco,
  email: u.email,
  grupoId: u.grupoId,
  ativo: u.ativo,
  doisFatores: u.totpAtivo,
  avatar: u.avatar,
});

export async function listar(): Promise<UsuarioResposta[]> {
  const usuarios = await dataSource.getRepository(Usuario).find({ order: { nome: "ASC" } });
  return usuarios.map(paraResposta);
}

/** Os outros usuários ativos, só com o nome: para escolher com quem compartilhar. */
export async function outrosAtivos(meuId: string): Promise<UsuarioResumo[]> {
  const usuarios = await dataSource
    .getRepository(Usuario)
    .find({ where: { ativo: true, id: Not(meuId) }, order: { nome: "ASC" } });
  return usuarios.map(({ id, nome }) => ({ id, nome }));
}

async function grupoOuErro(manager: EntityManager, id: string) {
  const grupo = await manager.findOneBy(GrupoPermissao, { id });
  if (!grupo) throw new AppError("Grupo de permissões não encontrado.", 422);
  return grupo;
}

async function garantirEmailLivre(manager: EntityManager, email: string, exceto?: string) {
  const outro = await manager.findOneBy(Usuario, { email, ...(exceto && { id: Not(exceto) }) });
  if (outro) throw new AppError("Já existe um usuário com este e-mail.", 409);
}

/** Só um administrador dá (ou mexe em quem tem) acesso total. */
function garantirPodeAdministrar(ator: UsuarioSessao, grupoAdministrador: boolean) {
  if (grupoAdministrador && !ator.administrador) {
    throw new AppError("Só um administrador pode dar ou alterar o acesso de administrador.", 403);
  }
}

/**
 * Ninguém dá mais poder do que tem: quem gerencia usuários e grupos sem ser administrador
 * só concede (no grupo ou colocando alguém num grupo) permissões que ele mesmo tem.
 */
function garantirSemEscalada(ator: UsuarioSessao, permissoes: readonly string[]) {
  if (ator.administrador) return;
  const minhas = new Set<string>(ator.permissoes);
  if (permissoes.some((p) => !minhas.has(p))) {
    throw new AppError("Você só pode dar permissões que você mesmo tem.", 403);
  }
}

export async function criar(
  ator: UsuarioSessao,
  contexto: Contexto,
  dados: UsuarioInput,
): Promise<UsuarioResposta> {
  exigirSenhaValida(dados.senha, dados.email);
  const senhaHash = await hashSenha(dados.senha);
  return dataSource.transaction(async (manager) => {
    const grupo = await grupoOuErro(manager, dados.grupoId);
    garantirPodeAdministrar(ator, grupo.administrador);
    garantirSemEscalada(ator, grupo.permissoes);
    await garantirEmailLivre(manager, dados.email);
    const usuario = await manager.save(
      manager.create(Usuario, {
        nome: dados.nome,
        apelido: dados.apelido,
        telefone: dados.telefone,
        nascimento: dados.nascimento,
        endereco: dados.endereco,
        email: dados.email,
        senhaHash,
        grupoId: grupo.id,
        ativo: dados.ativo,
      }),
    );
    // Cada usuário tem os próprios dados: começa com as categorias padrão, como todo mundo.
    await criarCategoriasPadrao(manager, usuario.id);
    await auditoria.registrar(manager, contexto, {
      entidade: "usuario",
      entidadeId: usuario.id,
      acao: "criar",
      depois: { nome: usuario.nome, email: usuario.email, grupo: grupo.nome },
    });
    return paraResposta(usuario);
  });
}

export async function atualizar(
  ator: UsuarioSessao,
  contexto: Contexto,
  id: string,
  dados: UsuarioEdicaoInput & { senha: string | null },
): Promise<UsuarioResposta> {
  if (dados.senha) exigirSenhaValida(dados.senha, dados.email);
  const senhaHash = dados.senha ? await hashSenha(dados.senha) : null;
  return dataSource.transaction(async (manager) => {
    const usuario = await manager.findOne(Usuario, {
      where: { id },
      relations: { grupo: true },
      lock: { mode: "pessimistic_write", tables: ["usuarios"] },
    });
    if (!usuario) throw new AppError("Usuário não encontrado.", 404);
    const grupo = await grupoOuErro(manager, dados.grupoId);
    garantirPodeAdministrar(ator, !!usuario.grupo?.administrador || grupo.administrador);
    if (grupo.id !== usuario.grupoId) garantirSemEscalada(ator, grupo.permissoes);
    if (id === ator.id && (!dados.ativo || dados.grupoId !== usuario.grupoId)) {
      throw new AppError("Você não pode desativar nem trocar o grupo de você mesmo.", 422);
    }
    // Senha e e-mail (o login) de outra pessoa: só o administrador. Com eles, quem gerencia
    // usuários entraria como a pessoa e veria as finanças dela.
    const trocaAcesso = !!dados.senha || dados.email !== usuario.email;
    if (trocaAcesso && id !== ator.id && !ator.administrador) {
      throw new AppError(
        "Só um administrador pode trocar a senha ou o e-mail de outra pessoa.",
        403,
      );
    }
    await garantirEmailLivre(manager, dados.email, id);

    // Sempre sobra um administrador ativo: sem ele, ninguém mais gerencia os usuários.
    const deixaDeSerAdmin = usuario.grupo?.administrador && (!grupo.administrador || !dados.ativo);
    if (deixaDeSerAdmin) {
      const outros = await manager.count(Usuario, {
        where: { id: Not(id), ativo: true, grupo: { administrador: true } },
      });
      if (outros === 0) throw new AppError("É preciso ter ao menos um administrador ativo.", 422);
    }

    await manager.update(Usuario, id, {
      nome: dados.nome,
      apelido: dados.apelido ?? null,
      telefone: dados.telefone ?? null,
      nascimento: dados.nascimento ?? null,
      endereco: dados.endereco ?? null,
      email: dados.email,
      grupoId: grupo.id,
      ativo: dados.ativo,
      ...(senhaHash && {
        senhaHash,
        senhaAlteradaEm: new Date(),
        tentativasFalhas: 0,
        bloqueadoAte: null,
      }),
    });
    // Desativado ou com senha nova: sai de todos os aparelhos na hora.
    if (!dados.ativo || senhaHash) await derrubarSessoes(manager, id);
    await auditoria.registrar(manager, contexto, {
      entidade: "usuario",
      entidadeId: id,
      acao: "atualizar",
      depois: {
        nome: dados.nome,
        email: dados.email,
        grupo: grupo.nome,
        ativo: dados.ativo,
        senhaRedefinida: !!senhaHash,
      },
    });
    return paraResposta(await manager.findOneByOrFail(Usuario, { id }));
  });
}

export async function listarGrupos(): Promise<Grupo[]> {
  const lista = await dataSource.getRepository(GrupoPermissao).find();
  const contagem = await dataSource
    .getRepository(Usuario)
    .createQueryBuilder("u")
    .select("u.grupo_id", "grupoId")
    .addSelect("COUNT(*)::int", "total")
    .groupBy("u.grupo_id")
    .getRawMany<{ grupoId: string; total: number }>();
  return lista
    .map((g) => ({
      id: g.id,
      nome: g.nome,
      administrador: g.administrador,
      permissoes: g.permissoes,
      usuarios: contagem.find((c) => c.grupoId === g.id)?.total ?? 0,
    }))
    .sort(
      (a, b) =>
        Number(b.administrador) - Number(a.administrador) || a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

async function garantirNomeLivre(manager: EntityManager, nome: string, exceto?: string) {
  const outro = await manager.findOneBy(GrupoPermissao, {
    nome: ILike(nome.replace(/[%_\\]/g, "\\$&")),
    ...(exceto && { id: Not(exceto) }),
  });
  if (outro) throw new AppError("Já existe um grupo com este nome.", 409);
}

async function grupoEditavel(manager: EntityManager, id: string) {
  const grupo = await manager.findOneBy(GrupoPermissao, { id });
  if (!grupo) throw new AppError("Grupo de permissões não encontrado.", 404);
  if (grupo.administrador) {
    throw new AppError("O grupo Administrador tem acesso a tudo e não pode ser alterado.", 422);
  }
  return grupo;
}

export async function criarGrupo(
  ator: UsuarioSessao,
  contexto: Contexto,
  dados: GrupoInput,
): Promise<Grupo> {
  garantirSemEscalada(ator, dados.permissoes);
  return dataSource.transaction(async (manager) => {
    await garantirNomeLivre(manager, dados.nome);
    const grupo = await manager.save(manager.create(GrupoPermissao, dados));
    await auditoria.registrar(manager, contexto, {
      entidade: "grupo_permissao",
      entidadeId: grupo.id,
      acao: "criar",
      depois: dados,
    });
    return { ...grupo, usuarios: 0 };
  });
}

export async function atualizarGrupo(
  ator: UsuarioSessao,
  contexto: Contexto,
  id: string,
  dados: GrupoInput,
) {
  await dataSource.transaction(async (manager) => {
    const atual = await grupoEditavel(manager, id);
    // Nem dar permissões a mais, nem mexer num grupo que tem mais poder do que quem edita.
    garantirSemEscalada(ator, [...atual.permissoes, ...dados.permissoes]);
    await garantirNomeLivre(manager, dados.nome, id);
    await manager.update(GrupoPermissao, id, dados);
    await auditoria.registrar(manager, contexto, {
      entidade: "grupo_permissao",
      entidadeId: id,
      acao: "atualizar",
      depois: dados,
    });
  });
  return (await listarGrupos()).find((g) => g.id === id) as Grupo;
}

/** Exclui o grupo; quem estava nele vai para `moverPara` (sem destino, só se estiver vazio). */
export async function excluirGrupo(
  ator: UsuarioSessao,
  contexto: Contexto,
  id: string,
  moverPara: string | null,
): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const grupo = await grupoEditavel(manager, id);
    const membros = await manager.countBy(Usuario, { grupoId: id });
    let destino: GrupoPermissao | null = null;
    if (membros) {
      if (!moverPara || moverPara === id) {
        throw new AppError("Há usuários neste grupo. Escolha para qual grupo eles vão.", 422);
      }
      destino = await grupoOuErro(manager, moverPara);
      garantirPodeAdministrar(ator, destino.administrador);
      garantirSemEscalada(ator, destino.permissoes);
      await manager.update(Usuario, { grupoId: id }, { grupoId: destino.id });
    }
    await manager.delete(GrupoPermissao, id);
    await auditoria.registrar(manager, contexto, {
      entidade: "grupo_permissao",
      entidadeId: id,
      acao: "excluir",
      antes: { nome: grupo.nome, permissoes: grupo.permissoes },
      ...(destino && { depois: { usuariosMovidosPara: destino.nome, usuarios: membros } }),
    });
  });
}

/** O que já tem movimentação não some: excluir apagaria o dinheiro registrado. */
const COM_MOVIMENTO = [
  "lancamentos",
  "transferencias",
  "movimentacoes",
  "faturas",
  "recorrencias",
  "orcamentos",
  "metas",
  "meta_movimentos",
  "anexos",
];

/** Os cadastros do usuário, na ordem em que podem ser apagados (sessões e regras vão juntas). */
const CADASTROS = [
  "DELETE FROM pessoas WHERE usuario_id = $1",
  "DELETE FROM categorias WHERE usuario_id = $1 AND pai_id IS NOT NULL",
  "DELETE FROM categorias WHERE usuario_id = $1",
  "DELETE FROM formas_pagamento WHERE usuario_id = $1",
  "DELETE FROM contas WHERE usuario_id = $1",
  "DELETE FROM instituicoes WHERE usuario_id = $1",
];

/**
 * Exclui um usuário que ainda não movimentou nada (ex.: cadastrado por engano), com os
 * cadastros dele. Quem já tem lançamentos, metas ou orçamento só pode ser desativado.
 * Os logs ficam, sem o autor.
 */
export async function excluir(ator: UsuarioSessao, contexto: Contexto, id: string) {
  if (id === ator.id) throw new AppError("Você não pode excluir você mesmo.", 422);
  await dataSource.transaction(async (manager) => {
    const usuario = await manager.findOne(Usuario, {
      where: { id },
      relations: { grupo: true },
      lock: { mode: "pessimistic_write", tables: ["usuarios"] },
    });
    if (!usuario) throw new AppError("Usuário não encontrado.", 404);
    garantirPodeAdministrar(ator, !!usuario.grupo?.administrador);
    if (usuario.grupo?.administrador && usuario.ativo) {
      const outros = await manager.count(Usuario, {
        where: { id: Not(id), ativo: true, grupo: { administrador: true } },
      });
      if (outros === 0) throw new AppError("É preciso ter ao menos um administrador ativo.", 422);
    }
    for (const tabela of COM_MOVIMENTO) {
      // Nome da tabela vem da lista fixa acima, nunca de quem pede.
      const [linha] = await manager.query<{ existe: boolean }[]>(
        "SELECT EXISTS (SELECT 1 FROM " + tabela + " WHERE usuario_id = $1) AS existe",
        [id],
      );
      if (linha?.existe) {
        throw new AppError(
          "Este usuário já tem lançamentos, metas ou orçamento. Para tirar o acesso, desative-o.",
          422,
        );
      }
    }
    for (const sql of CADASTROS) await manager.query(sql, [id]);
    await manager.delete(Usuario, id);
    await auditoria.registrar(manager, contexto, {
      entidade: "usuario",
      entidadeId: id,
      acao: "excluir",
      antes: { nome: usuario.nome, email: usuario.email, grupo: usuario.grupo?.nome ?? null },
    });
  });
}
