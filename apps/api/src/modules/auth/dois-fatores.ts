import { createHash, randomBytes } from "node:crypto";
import type { Inicio2fa, Situacao2fa } from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { env } from "../../config/env.ts";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import { verificarSenha } from "./senha.ts";
import { base32, cifrar, decifrar, enderecoOtpauth, novoSegredo, passoDoCodigo } from "./totp.ts";
import { Usuario } from "./usuario.entity.ts";

const QUANTIDADE_CODIGOS = 8;

function chave(): Buffer {
  if (!env.TOTP_CHAVE) {
    throw new AppError(
      "O 2FA ainda não foi configurado no servidor. Fale com quem cuida dele.",
      503,
    );
  }
  return Buffer.from(env.TOTP_CHAVE, "base64");
}

/** Código de recuperação sem espaços nem traço, em maiúsculas, para comparar. */
const normalizar = (codigo: string) => codigo.replace(/[\s-]/g, "").toUpperCase();
const hashCodigo = (codigo: string) =>
  createHash("sha256").update(normalizar(codigo)).digest("hex");

/** "K7Q2-M9XP": 8 letras e números do base32 (sem 0, 1, 8 e 9, que se confundem). */
function novoCodigo(): string {
  const texto = base32(randomBytes(5));
  return `${texto.slice(0, 4)}-${texto.slice(4, 8)}`;
}

async function buscar(manager: EntityManager, id: string): Promise<Usuario> {
  return manager.findOneOrFail(Usuario, { where: { id }, lock: { mode: "pessimistic_write" } });
}

/**
 * Confere o código (do app ou de recuperação) e o consome: o código do app não vale de novo
 * no mesmo passo de 30 s, e o de recuperação sai da lista. Devolve se valeu.
 */
export async function consumirCodigo(
  manager: EntityManager,
  usuario: Usuario,
  codigo: string,
): Promise<boolean> {
  if (usuario.totpSegredo) {
    const passo = passoDoCodigo(decifrar(usuario.totpSegredo, chave()), codigo.replace(/\s/g, ""));
    if (passo !== null && passo > Number(usuario.totpUltimoPasso ?? -1)) {
      await manager.update(Usuario, usuario.id, { totpUltimoPasso: passo });
      return true;
    }
  }
  const hash = hashCodigo(codigo);
  if (usuario.totpAtivo && usuario.codigosRecuperacao.includes(hash)) {
    await manager.update(Usuario, usuario.id, {
      codigosRecuperacao: usuario.codigosRecuperacao.filter((c) => c !== hash),
    });
    return true;
  }
  return false;
}

export async function situacao(usuarioId: string): Promise<Situacao2fa> {
  const usuario = await dataSource.manager.findOneByOrFail(Usuario, { id: usuarioId });
  return { ativo: usuario.totpAtivo, codigosRestantes: usuario.codigosRecuperacao.length };
}

/** Gera um segredo novo (ainda sem ligar o 2FA) e devolve o que o app autenticador precisa. */
export async function iniciar(usuarioId: string): Promise<Inicio2fa> {
  return dataSource.transaction(async (manager) => {
    const usuario = await buscar(manager, usuarioId);
    if (usuario.totpAtivo) throw new AppError("O 2FA já está ativo.", 422);
    const segredo = novoSegredo();
    await manager.update(Usuario, usuarioId, {
      totpSegredo: cifrar(segredo, chave()),
      totpUltimoPasso: null,
    });
    return {
      chave: base32(segredo)
        .replace(/(.{4})/g, "$1 ")
        .trim(),
      endereco: enderecoOtpauth(segredo, usuario.email),
    };
  });
}

/** Liga o 2FA depois que um código do app confere. Devolve os códigos de recuperação (só agora). */
export async function ativar(usuarioId: string, codigo: string): Promise<string[]> {
  return dataSource.transaction(async (manager) => {
    const usuario = await buscar(manager, usuarioId);
    if (usuario.totpAtivo) throw new AppError("O 2FA já está ativo.", 422);
    if (!usuario.totpSegredo) throw new AppError("Comece a ativação de novo.", 422);
    if (!(await consumirCodigo(manager, usuario, codigo))) {
      throw new AppError("Código inválido. Confira a hora do celular e tente de novo.", 422);
    }
    const codigos = Array.from({ length: QUANTIDADE_CODIGOS }, novoCodigo);
    await manager.update(Usuario, usuarioId, {
      totpAtivo: true,
      codigosRecuperacao: codigos.map(hashCodigo),
    });
    return codigos;
  });
}

/** Desliga o 2FA: pede a senha e um código, para quem pegou a sessão aberta não conseguir. */
export async function desativar(usuarioId: string, senha: string, codigo: string): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const usuario = await buscar(manager, usuarioId);
    if (!usuario.totpAtivo) throw new AppError("O 2FA não está ativo.", 422);
    const senhaCerta = await verificarSenha(usuario.senhaHash, senha);
    if (!senhaCerta || !(await consumirCodigo(manager, usuario, codigo))) {
      throw new AppError("Senha ou código inválido.", 422);
    }
    await manager.update(Usuario, usuarioId, {
      totpAtivo: false,
      totpSegredo: null,
      totpUltimoPasso: null,
      codigosRecuperacao: [],
    });
  });
}
