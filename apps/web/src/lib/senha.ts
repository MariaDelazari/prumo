/** Sem letras e números que se confundem ao ditar ou copiar à mão (l, 1, I, O, 0). */
const CARACTERES = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Senha forte para entregar a alguém: 4 blocos de 4 (ex.: "k7Qm-Xp3R-aZ9d-Hw4t"), gerada
 * com o sorteio seguro do navegador. A pessoa troca depois no Perfil.
 */
export function gerarSenha(): string {
  const sorteio = crypto.getRandomValues(new Uint32Array(16));
  const letras = Array.from(sorteio, (n) => CARACTERES[n % CARACTERES.length]);
  return [0, 4, 8, 12].map((i) => letras.slice(i, i + 4).join("")).join("-");
}
