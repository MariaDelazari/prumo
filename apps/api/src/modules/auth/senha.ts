import { hash, verify } from "@node-rs/argon2";
import { SENHA_TAMANHO_MAXIMO } from "@prumo/shared";

export const SENHA_TAMANHO_MINIMO = 12;

// Parâmetros de argon2id recomendados pela OWASP (19 MiB, 2 iterações, 1 thread).
const OPCOES_ARGON2 = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

const TRECHOS_PROIBIDOS = ["senha", "password", "prumo", "123456", "qwerty", "abcdef"];

export function hashSenha(senha: string): Promise<string> {
  return hash(senha, OPCOES_ARGON2);
}

export async function verificarSenha(senhaHash: string, senha: string): Promise<boolean> {
  try {
    return await verify(senhaHash, senha);
  } catch {
    return false;
  }
}

let hashFicticio: Promise<string> | undefined;

/**
 * Hash usado quando o e-mail não existe: o login leva o mesmo tempo nos dois casos,
 * então ninguém descobre se um e-mail está cadastrado medindo a resposta.
 */
export function obterHashFicticio(): Promise<string> {
  hashFicticio ??= hashSenha("senha-ficticia-para-tempo-constante");
  return hashFicticio;
}

/** Devolve a lista de problemas da senha; vazia quando a senha é aceita. */
export function validarPoliticaSenha(senha: string, email: string): string[] {
  const problemas: string[] = [];
  const minuscula = senha.toLowerCase();
  const usuarioEmail = email.split("@")[0]?.toLowerCase() ?? "";

  if (senha.length < SENHA_TAMANHO_MINIMO) {
    problemas.push(`A senha precisa ter ao menos ${SENHA_TAMANHO_MINIMO} caracteres.`);
  }
  if (senha.length > SENHA_TAMANHO_MAXIMO) {
    problemas.push(`A senha pode ter no máximo ${SENHA_TAMANHO_MAXIMO} caracteres.`);
  }
  if (new Set(senha).size < 5) {
    problemas.push("A senha precisa ter mais variedade de caracteres.");
  }
  if (TRECHOS_PROIBIDOS.some((trecho) => minuscula.includes(trecho))) {
    problemas.push("A senha não pode conter palavras ou sequências óbvias (ex.: senha, 123456).");
  }
  if (usuarioEmail.length >= 4 && minuscula.includes(usuarioEmail)) {
    problemas.push("A senha não pode conter o seu e-mail.");
  }
  return problemas;
}
