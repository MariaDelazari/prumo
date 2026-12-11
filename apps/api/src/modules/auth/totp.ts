import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PASSO_SEGUNDOS = 30;

/** Base32 (RFC 4648, sem "="), o formato que os aplicativos autenticadores leem. */
export function base32(dados: Buffer): string {
  let bits = 0;
  let valor = 0;
  let saida = "";
  for (const byte of dados) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      saida += ALFABETO[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) saida += ALFABETO[(valor << (5 - bits)) & 31];
  return saida;
}

export function deBase32(texto: string): Buffer {
  const bytes: number[] = [];
  let bits = 0;
  let valor = 0;
  for (const letra of texto.replace(/[\s=]/g, "").toUpperCase()) {
    const indice = ALFABETO.indexOf(letra);
    if (indice < 0) throw new Error("Base32 inválido.");
    valor = (valor << 5) | indice;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export const novoSegredo = () => randomBytes(20);

/** Código de 6 dígitos de um passo de 30 s (RFC 6238 com HMAC-SHA1, o padrão dos apps). */
export function codigoDoPasso(segredo: Buffer, passo: number): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const hmac = createHmac("sha1", segredo).update(contador).digest();
  const deslocamento = (hmac[hmac.length - 1] as number) & 0x0f;
  const numero = (hmac.readUInt32BE(deslocamento) & 0x7fffffff) % 1_000_000;
  return String(numero).padStart(6, "0");
}

export const passoAtual = (agora = Date.now()) => Math.floor(agora / 1000 / PASSO_SEGUNDOS);

/**
 * Passo em que o código vale, aceitando um passo antes ou depois (relógio do celular um
 * pouco adiantado ou atrasado); null se não vale. Comparação em tempo constante.
 */
export function passoDoCodigo(segredo: Buffer, codigo: string, agora = Date.now()): number | null {
  if (!/^\d{6}$/.test(codigo)) return null;
  const atual = passoAtual(agora);
  for (const passo of [atual - 1, atual, atual + 1]) {
    if (timingSafeEqual(Buffer.from(codigoDoPasso(segredo, passo)), Buffer.from(codigo))) {
      return passo;
    }
  }
  return null;
}

/** Endereço que os apps autenticadores abrem (e que um QR code carregaria). */
export function enderecoOtpauth(segredo: Buffer, email: string): string {
  const rotulo = encodeURIComponent(`Prumo:${email}`);
  return `otpauth://totp/${rotulo}?secret=${base32(segredo)}&issuer=Prumo&algorithm=SHA1&digits=6&period=30`;
}

/** Cifra o segredo para o banco (AES-256-GCM): "iv.tag.conteúdo", em base64url. */
export function cifrar(segredo: Buffer, chave: Buffer): string {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", chave, iv);
  const conteudo = Buffer.concat([cifra.update(segredo), cifra.final()]);
  return [iv, cifra.getAuthTag(), conteudo].map((b) => b.toString("base64url")).join(".");
}

export function decifrar(texto: string, chave: Buffer): Buffer {
  const [iv, tag, conteudo] = texto.split(".").map((p) => Buffer.from(p, "base64url"));
  if (!iv || !tag || !conteudo) throw new Error("Segredo cifrado inválido.");
  const decifra = createDecipheriv("aes-256-gcm", chave, iv);
  decifra.setAuthTag(tag);
  return Buffer.concat([decifra.update(conteudo), decifra.final()]);
}
