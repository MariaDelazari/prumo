import { createHash, randomBytes } from "node:crypto";
import type { LoginInput, UsuarioSessao } from "@prumo/shared";
import { LessThan } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import * as doisFatores from "./dois-fatores.ts";
import { hashSenha, obterHashFicticio, validarPoliticaSenha, verificarSenha } from "./senha.ts";
import { Sessao } from "./sessao.entity.ts";
import { Usuario } from "./usuario.entity.ts";

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

const SESSAO_INATIVIDADE_MS = 7 * DIA;
const SESSAO_DURACAO_MAXIMA_MS = 30 * DIA;
/** Evita gravar no banco a cada requisição: o último uso é atualizado no máximo a cada 5 min. */
const SESSAO_INTERVALO_TOQUE_MS = 5 * MINUTO;

const FALHAS_ANTES_DO_BLOQUEIO = 5;
const BLOQUEIO_MAXIMO_MINUTOS = 60;

const MENSAGEM_CREDENCIAIS = "E-mail ou senha inválidos.";
const MENSAGEM_BLOQUEIO = "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.";

interface ContextoRequisicao {
  ip: string | null;
  userAgent: string | null;
}

interface SessaoAtiva {
  sessaoId: string;
  usuario: UsuarioSessao;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function paraUsuarioSessao(usuario: Usuario): UsuarioSessao {
  return { id: usuario.id, email: usuario.email };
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
  const usuario = await dataSource.getRepository(Usuario).findOneBy({ email: dados.email });

  if (usuario?.bloqueadoAte && usuario.bloqueadoAte > new Date()) {
    throw new AppError(MENSAGEM_BLOQUEIO, 429);
  }

  // Verifica sempre um hash, exista ou não o usuário (tempo de resposta constante).
  const senhaCorreta = await verificarSenha(
    usuario?.senhaHash ?? (await obterHashFicticio()),
    dados.senha,
  );

  if (!usuario || !senhaCorreta || !usuario.ativo) {
    if (usuario && !senhaCorreta) await registrarFalha(usuario.id);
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
  });

  return { tipo: "sessao", token, expiraEm, usuario: paraUsuarioSessao(usuario) };
}

export async function validarSessao(token: string): Promise<SessaoAtiva | null> {
  const repositorio = dataSource.getRepository(Sessao);
  const sessao = await repositorio.findOne({
    where: { tokenHash: hashToken(token) },
    relations: { usuario: true },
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

export async function logout(token: string): Promise<void> {
  await dataSource.getRepository(Sessao).delete({ tokenHash: hashToken(token) });
}

export async function logoutTodos(usuarioId: string): Promise<void> {
  await dataSource.getRepository(Sessao).delete({ usuarioId });
}

function exigirSenhaValida(senha: string, email: string): void {
  const problemas = validarPoliticaSenha(senha, email);
  if (problemas.length > 0) throw new AppError(problemas.join(" "), 400);
}

/** Usado pelo comando de instalação. O Prumo tem um único usuário. */
export async function criarUsuario(email: string, senha: string): Promise<UsuarioSessao> {
  exigirSenhaValida(senha, email);
  const senhaHash = await hashSenha(senha);

  return dataSource.transaction(async (manager) => {
    // Lock de tabela curto: impede que dois comandos simultâneos criem dois usuários.
    await manager.query("LOCK TABLE usuarios IN EXCLUSIVE MODE");
    if ((await manager.count(Usuario)) > 0) {
      throw new AppError("Já existe um usuário cadastrado. Use o comando redefinir-senha.", 409);
    }
    const usuario = manager.create(Usuario, { email, senhaHash });
    await manager.save(usuario);
    return paraUsuarioSessao(usuario);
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
    });
    await manager.delete(Sessao, { usuarioId: usuario.id });
  });
}
