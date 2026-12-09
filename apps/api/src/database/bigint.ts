import pg from "pg";

/**
 * Valores em dinheiro são centavos em colunas BIGINT. O driver entrega BIGINT como texto;
 * aqui ele vira number, e um valor que o JavaScript não representa com exatidão
 * gera erro em vez de ser arredondado em silêncio.
 */
export function lerBigint(valor: string): number {
  const numero = Number(valor);
  if (!Number.isSafeInteger(numero)) {
    throw new RangeError(`Valor BIGINT fora do intervalo seguro: ${valor}`);
  }
  return numero;
}

pg.types.setTypeParser(pg.types.builtins.INT8, lerBigint);
