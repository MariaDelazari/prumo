import { createHash, randomBytes } from "node:crypto";
import {
  type AvatarInput,
  type CapaInput,
  type Endereco,
  type LoginInput,
  TAMANHO_MAXIMO_CAPA,
  TAMANHO_MAXIMO_FOTO,
  TODAS_AS_PERMISSOES,
  type UsuarioSessao,
} from "@prumo/shared";
import { type EntityManager, LessThan, Not } from "typeorm";
import { env } from "../../config/env.ts";
import { dataSource } from "../../database/data-source.ts";
import { emailConfigurado, enviarEmail } from "../../shared/email.ts";
import { tipoPeloConteudo } from "../../shared/arquivos.ts";
import { AppError } from "../../shared/errors.ts";
import { logger } from "../../shared/logger.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as doisFatores from "./dois-fatores.ts";
import { hashSenha, obterHashFicticio, validarPoliticaSenha, verificarSenha } from "./senha.ts";
import { Sessao } from "./sessao.entity.ts";
import { criarCategoriasPadrao } from "../categorias/padrao.ts";
import { GrupoPermissao } from "../usuarios/grupo.entity.ts";
import { Usuario } from "./usuario.entity.ts";

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

export const SESSAO_INATIVIDADE_MS = 7 * DIA;
const SESSAO_DURACAO_MAXIMA_MS = 30 * DIA;
/** Evita gravar no banco a cada requisição: o último uso é atualizado no máximo a cada 5 min. */
const SESSAO_INTERVALO_TOQUE_MS = 5 * MINUTO;

const RECUPERACAO_VALIDADE_MS = 30 * MINUTO;
/** Um e-mail de recuperação a cada 2 minutos, no máximo: não vira spam na caixa de entrada. */
const RECUPERACAO_INTERVALO_MS = 2 * MINUTO;

const FALHAS_ANTES_DO_BLOQUEIO = 5;
const BLOQUEIO_MAXIMO_MINUTOS = 60;

const MENSAGEM_CREDENCIAIS = "E-mail ou senha inválidos.";
const MENSAGEM_BLOQUEIO = "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.";

interface ContextoRequisicao {
  ip: string | null;
  userAgent: string | null;
  requestId?: string | null;
}

/** Entradas, saídas e tentativas erradas também vão para os logs, no id da pessoa. */
function registrarSessao(
  manager: EntityManager,
  usuarioId: string,
  contexto: ContextoRequisicao,
  acao: string,
  depois?: object,
) {
  return auditoria.registrar(
    manager,
    { usuarioId, requestId: contexto.requestId ?? null, ip: contexto.ip?.slice(0, 64) ?? null },
    { entidade: "sessao", entidadeId: usuarioId, acao, depois },
  );
}

interface SessaoAtiva {
  sessaoId: string;
  usuario: UsuarioSessao;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** O usuário vem sempre com o grupo carregado: as permissões saem dele. */
export function paraUsuarioSessao(usuario: Usuario): UsuarioSessao {
  const administrador = !!usuario.grupo?.administrador;
  return {
    id: usuario.id,
    email: usuario.email,
    nome: usuario.nome,
    administrador,
    permissoes: administrador ? TODAS_AS_PERMISSOES : (usuario.grupo?.permissoes ?? []),
    grupo: usuario.grupo?.nome ?? "",
    apelido: usuario.apelido,
    telefone: usuario.telefone,
    nascimento: usuario.nascimento,
    endereco: usuario.endereco,
    avatar: usuario.avatar,
    capa: usuario.capa,
    membroDesde: usuario.criadoEm.toISOString(),
  };
}

/** Tempo de bloqueio que dobra a cada falha extra: 1, 2, 4… até 60 minutos. */
function minutosDeBloqueio(falhas: number): number {
  if (falhas < FALHAS_ANTES_DO_BLOQUEIO) return 0;
  return Math.min(2 ** (falhas - FALHAS_ANTES_DO_BLOQUEIO), BLOQUEIO_MAXIMO_MINUTOS);
}

async function registrarFalha(usuarioId: string): Promise<void> {
  await dataSource.transaction(async (manager) => {
    // Trava a linha: tentativas simultâneas são contadas uma a uma, sem perder nenhuma.
    const usuario = await manager.findOneOrFail(Usuario, {
      where: { id: usuarioId },
      lock: { mode: "pessimistic_write" },
    });
    const falhas = usuario.tentativasFalhas + 1;
    const minutos = minutosDeBloqueio(falhas);

    await manager.update(Usuario, usuarioId, {
      tentativasFalhas: falhas,
      bloqueadoAte: minutos > 0 ? new Date(Date.now() + minutos * MINUTO) : null,
    });
  });
}

/** Senha certa e 2FA ativo, mas sem código: a tela pede o código e manda de novo. */
export type ResultadoLogin =
  { tipo: "sessao"; token: string; expiraEm: Date; usuario: UsuarioSessao } | { tipo: "codigo" };

export async function login(
  dados: LoginInput,
  contexto: ContextoRequisicao,
): Promise<ResultadoLogin> {
  const usuario = await dataSource
    .getRepository(Usuario)
    .findOne({ where: { email: dados.email }, relations: { grupo: true } });

  if (usuario?.bloqueadoAte && usuario.bloqueadoAte > new Date()) {
    throw new AppError(MENSAGEM_BLOQUEIO, 429);
  }

  // Verifica sempre um hash, exista ou não o usuário (tempo de resposta constante).
  const senhaCorreta = await verificarSenha(
    usuario?.senhaHash ?? (await obterHashFicticio()),
    dados.senha,
  );

  if (!usuario || !senhaCorreta || !usuario.ativo) {
    if (usuario && !senhaCorreta) {
      await registrarFalha(usuario.id);
      await registrarSessao(dataSource.manager, usuario.id, contexto, "falha_login", {
        motivo: "Senha errada",
      });
    }
    throw new AppError(MENSAGEM_CREDENCIAIS, 401);
  }

  if (usuario.totpAtivo) {
    if (!dados.codigo) return { tipo: "codigo" };
    const valeu = await dataSource.transaction(async (manager) => {
      const atual = await manager.findOneOrFail(Usuario, {
        where: { id: usuario.id },
        lock: { mode: "pessimistic_write" },
      });
      return doisFatores.consumirCodigo(manager, atual, dados.codigo as string);
    });
    if (!valeu) {
      // Código errado conta como tentativa falha: bloqueia quem tenta adivinhar.
      await registrarFalha(usuario.id);
      await registrarSessao(dataSource.manager, usuario.id, contexto, "falha_login", {
        motivo: "Código de verificação errado",
      });
      throw new AppError("Código inválido.", 401);
    }
  }

  const token = randomBytes(32).toString("base64url");
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + SESSAO_DURACAO_MAXIMA_MS);

  await dataSource.transaction(async (manager) => {
    await manager.update(Usuario, usuario.id, { tentativasFalhas: 0, bloqueadoAte: null });
    // Aproveita o login para remover sessões vencidas deste usuário.
    await manager.delete(Sessao, { usuarioId: usuario.id, expiraEm: LessThan(agora) });
    await manager.insert(Sessao, {
      usuarioId: usuario.id,
      tokenHash: hashToken(token),
      ultimoUsoEm: agora,
      expiraEm,
      ip: contexto.ip?.slice(0, 64) ?? null,
      userAgent: contexto.userAgent?.slice(0, 500) ?? null,
    });
    await registrarSessao(manager, usuario.id, contexto, "entrar", {
      aparelho: contexto.userAgent?.slice(0, 300) ?? null,
    });
  });

  return { tipo: "sessao", token, expiraEm, usuario: paraUsuarioSessao(usuario) };
}

export async function validarSessao(token: string): Promise<SessaoAtiva | null> {
  const repositorio = dataSource.getRepository(Sessao);
  const sessao = await repositorio.findOne({
    where: { tokenHash: hashToken(token) },
    relations: { usuario: { grupo: true } },
  });
  if (!sessao) return null;

  const agora = Date.now();
  const expirou =
    sessao.expiraEm.getTime() <= agora ||
    sessao.ultimoUsoEm.getTime() + SESSAO_INATIVIDADE_MS <= agora;

  if (expirou || !sessao.usuario.ativo) {
    await repositorio.delete(sessao.id);
    return null;
  }

  if (agora - sessao.ultimoUsoEm.getTime() > SESSAO_INTERVALO_TOQUE_MS) {
    await repositorio.update(sessao.id, { ultimoUsoEm: new Date(agora) });
  }

  return { sessaoId: sessao.id, usuario: paraUsuarioSessao(sessao.usuario) };
}

export async function logout(token: string, contexto: ContextoRequisicao): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const sessao = await manager.findOneBy(Sessao, { tokenHash: hashToken(token) });
    if (!sessao) return;
    await manager.delete(Sessao, sessao.id);
    await registrarSessao(manager, sessao.usuarioId, contexto, "sair");
  });
}

export async function logoutTodos(usuarioId: string): Promise<void> {
  await dataSource.getRepository(Sessao).delete({ usuarioId });
}

function exigirSenhaValida(senha: string, email: string): void {
  const problemas = validarPoliticaSenha(senha, email);
  if (problemas.length > 0) throw new AppError(problemas.join(" "), 400);
}

/** O grupo que tem tudo. Existe desde a migração; num banco recém-limpo, é recriado. */
export async function grupoAdministrador(manager: EntityManager): Promise<GrupoPermissao> {
  const existente = await manager.findOneBy(GrupoPermissao, { administrador: true });
  return (
    existente ??
    (await manager.save(
      manager.create(GrupoPermissao, { nome: "Administrador", administrador: true }),
    ))
  );
}

/**
 * Usado pelo comando de instalação: cria o primeiro usuário, no grupo Administrador.
 * Os outros usuários são cadastrados pela tela, em Configurações › Usuários.
 */
export async function criarUsuario(
  email: string,
  senha: string,
  opcoes: { categoriasPadrao?: boolean } = {},
): Promise<UsuarioSessao> {
  exigirSenhaValida(senha, email);
  const senhaHash = await hashSenha(senha);

  return dataSource.transaction(async (manager) => {
    // Lock de tabela curto: impede que dois comandos simultâneos criem dois usuários.
    await manager.query("LOCK TABLE usuarios IN EXCLUSIVE MODE");
    if ((await manager.count(Usuario)) > 0) {
      throw new AppError("Já existe um usuário cadastrado. Use o comando redefinir-senha.", 409);
    }
    const grupo = await grupoAdministrador(manager);
    const usuario = manager.create(Usuario, {
      email,
      senhaHash,
      nome: email.split("@")[0] ?? email,
      grupoId: grupo.id,
    });
    await manager.save(usuario);
    if (opcoes.categoriasPadrao) await criarCategoriasPadrao(manager, usuario.id);
    return paraUsuarioSessao({ ...usuario, grupo });
  });
}

/** Redefine a senha e encerra todas as sessões abertas. */
export async function redefinirSenha(email: string, novaSenha: string): Promise<void> {
  exigirSenhaValida(novaSenha, email);
  const senhaHash = await hashSenha(novaSenha);

  await dataSource.transaction(async (manager) => {
    const usuario = await manager.findOneBy(Usuario, { email });
    if (!usuario) throw new AppError("Usuário não encontrado.", 404);
    await manager.update(Usuario, usuario.id, {
      senhaHash,
      senhaAlteradaEm: new Date(),
      tentativasFalhas: 0,
      bloqueadoAte: null,
      recuperacaoHash: null,
      recuperacaoExpiraEm: null,
    });
    await manager.delete(Sessao, { usuarioId: usuario.id });
  });
}

/**
 * "Esqueci minha senha": manda por e-mail um link de uso único que vale 30 minutos.
 * A resposta é a mesma exista ou não o e-mail, e o envio não é esperado (o tempo
 * de resposta também não revela nada).
 */
export async function pedirRecuperacao(email: string): Promise<void> {
  if (!emailConfigurado()) {
    throw new AppError("A recuperação por e-mail não está disponível neste servidor.", 503);
  }
  const repositorio = dataSource.getRepository(Usuario);
  const usuario = await repositorio.findOneBy({ email });
  if (!usuario?.ativo) return;
  const pediuAgora =
    usuario.recuperacaoExpiraEm &&
    usuario.recuperacaoExpiraEm.getTime() - RECUPERACAO_VALIDADE_MS + RECUPERACAO_INTERVALO_MS >
      Date.now();
  if (pediuAgora) return;

  // Um pedido novo invalida o link anterior.
  const token = randomBytes(32).toString("base64url");
  await repositorio.update(usuario.id, {
    recuperacaoHash: hashToken(token),
    recuperacaoExpiraEm: new Date(Date.now() + RECUPERACAO_VALIDADE_MS),
  });
  // Depois do "#" o token não vai para o servidor nem para logs de acesso.
  const link = `${env.APP_ORIGIN}/recuperar-senha#${token}`;
  void enviarEmail({
    para: usuario.email,
    assunto: "Prumo: redefinir sua senha",
    texto: [
      "Recebemos um pedido para redefinir a senha do seu Prumo.",
      "",
      `Abra este link para criar uma nova senha (vale por 30 minutos e uma vez só):`,
      link,
      "",
      "Se não foi você, ignore este e-mail: sua senha continua a mesma.",
    ].join("\n"),
  }).catch((erro: unknown) => logger.error({ err: erro }, "Falha ao enviar e-mail de recuperação"));
}

const LINK_INVALIDO = "Este link é inválido ou já expirou. Peça um novo.";

/** Troca a senha pelo link do e-mail: o link deixa de valer e todas as sessões caem. */
export async function recuperarSenha(token: string, novaSenha: string): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const usuario = await manager.findOne(Usuario, {
      where: { recuperacaoHash: hashToken(token) },
      lock: { mode: "pessimistic_write" },
    });
    const valido =
      usuario?.ativo && usuario.recuperacaoExpiraEm && usuario.recuperacaoExpiraEm > new Date();
    if (!usuario || !valido) throw new AppError(LINK_INVALIDO, 400);
    exigirSenhaValida(novaSenha, usuario.email);

    await manager.update(Usuario, usuario.id, {
      senhaHash: await hashSenha(novaSenha),
      senhaAlteradaEm: new Date(),
      tentativasFalhas: 0,
      bloqueadoAte: null,
      recuperacaoHash: null,
      recuperacaoExpiraEm: null,
    });
    await manager.delete(Sessao, { usuarioId: usuario.id });
  });
}

/** Troca a própria senha (pede a atual). As outras sessões caem; a de agora continua. */
export async function trocarSenha(
  usuarioId: string,
  sessaoId: string,
  atual: string,
  nova: string,
): Promise<void> {
  const usuario = await dataSource.getRepository(Usuario).findOneByOrFail({ id: usuarioId });
  if (!(await verificarSenha(usuario.senhaHash, atual))) {
    throw new AppError("A senha atual não confere.", 400);
  }
  exigirSenhaValida(nova, usuario.email);
  await dataSource.transaction(async (manager) => {
    await manager.update(Usuario, usuarioId, {
      senhaHash: await hashSenha(nova),
      senhaAlteradaEm: new Date(),
    });
    await manager.delete(Sessao, { usuarioId, id: Not(sessaoId) });
  });
}

/** Nome e e-mail do próprio usuário. O e-mail é o login: trocar exige a senha atual. */
export async function atualizarPerfil(
  usuarioId: string,
  dados: {
    nome: string;
    email: string;
    senha?: string | null;
    apelido: string | null;
    telefone: string | null;
    nascimento: string | null;
    endereco: Endereco | null;
  },
): Promise<UsuarioSessao> {
  await dataSource.transaction(async (manager) => {
    const usuario = await manager.findOneByOrFail(Usuario, { id: usuarioId });
    if (dados.email !== usuario.email) {
      if (!dados.senha || !(await verificarSenha(usuario.senhaHash, dados.senha))) {
        throw new AppError("Para trocar o e-mail, confirme a sua senha atual.", 400);
      }
      if (await manager.existsBy(Usuario, { email: dados.email, id: Not(usuarioId) })) {
        throw new AppError("Já existe um usuário com este e-mail.", 409);
      }
    }
    const { nome, email, apelido, telefone, nascimento, endereco } = dados;
    await manager.update(Usuario, usuarioId, {
      nome,
      email,
      apelido,
      telefone,
      nascimento,
      endereco,
    });
  });
  const atualizado = await dataSource
    .getRepository(Usuario)
    .findOneOrFail({ where: { id: usuarioId }, relations: { grupo: true } });
  return paraUsuarioSessao(atualizado);
}

const comGrupo = (usuarioId: string) =>
  dataSource
    .getRepository(Usuario)
    .findOneOrFail({ where: { id: usuarioId }, relations: { grupo: true } })
    .then(paraUsuarioSessao);

/** Ícone ou iniciais no lugar da foto (que é apagada). */
export async function definirAvatar(
  usuarioId: string,
  avatar: AvatarInput,
): Promise<UsuarioSessao> {
  await dataSource.getRepository(Usuario).update(usuarioId, { avatar, foto: null, fotoMime: null });
  return comGrupo(usuarioId);
}

/** Só JPG, PNG ou WebP (pelo conteúdo, não pelo nome) e dentro do limite. */
function tipoDaImagem(dados: Buffer, limite: number, grande: string) {
  const mime = tipoPeloConteudo(dados);
  if (!mime || mime === "application/pdf") {
    throw new AppError("Envie uma imagem em JPG, PNG ou WebP.", 422);
  }
  if (dados.length > limite) throw new AppError(grande, 413);
  return mime;
}

/** Foto nova: até 400 KB. */
export async function definirFoto(usuarioId: string, dados: Buffer): Promise<UsuarioSessao> {
  const mime = tipoDaImagem(dados, TAMANHO_MAXIMO_FOTO, "A foto passou de 400 KB.");
  await dataSource.getRepository(Usuario).update(usuarioId, {
    foto: dados,
    fotoMime: mime,
    // A versão vai no endereço da foto: trocar a foto não mostra a antiga do cache.
    avatar: { tipo: "foto", versao: Date.now() },
  });
  return comGrupo(usuarioId);
}

/** A foto de um usuário, para mostrar no menu, no perfil e nas listas. */
export async function fotoDe(usuarioId: string): Promise<{ dados: Buffer; mime: string }> {
  const usuario = await dataSource
    .getRepository(Usuario)
    .createQueryBuilder("u")
    .addSelect("u.foto")
    .where("u.id = :usuarioId", { usuarioId })
    .getOne();
  if (!usuario?.foto || !usuario.fotoMime) throw new AppError("Foto não encontrada.", 404);
  return { dados: usuario.foto, mime: usuario.fotoMime };
}

/** Um fundo pronto na capa (a imagem, se havia, é apagada). */
export async function definirCapa(usuarioId: string, capa: CapaInput): Promise<UsuarioSessao> {
  await dataSource
    .getRepository(Usuario)
    .update(usuarioId, { capa, capaImagem: null, capaMime: null });
  return comGrupo(usuarioId);
}

/** Imagem nova na capa: até 1 MB. */
export async function definirCapaImagem(usuarioId: string, dados: Buffer): Promise<UsuarioSessao> {
  const mime = tipoDaImagem(dados, TAMANHO_MAXIMO_CAPA, "A imagem da capa passou de 1 MB.");
  await dataSource.getRepository(Usuario).update(usuarioId, {
    capaImagem: dados,
    capaMime: mime,
    capa: { tipo: "imagem", versao: Date.now() },
  });
  return comGrupo(usuarioId);
}

export async function capaDe(usuarioId: string): Promise<{ dados: Buffer; mime: string }> {
  const usuario = await dataSource
    .getRepository(Usuario)
    .createQueryBuilder("u")
    .addSelect("u.capaImagem")
    .where("u.id = :usuarioId", { usuarioId })
    .getOne();
  if (!usuario?.capaImagem || !usuario.capaMime) throw new AppError("Capa não encontrada.", 404);
  return { dados: usuario.capaImagem, mime: usuario.capaMime };
}

/** Encerra todas as sessões do usuário (desativado ou com a senha redefinida). */
export async function derrubarSessoes(manager: EntityManager, usuarioId: string) {
  await manager.delete(Sessao, { usuarioId });
}

export { exigirSenhaValida };
