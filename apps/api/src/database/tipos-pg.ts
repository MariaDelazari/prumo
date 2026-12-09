import pg from "pg";

/**
 * Como o driver do Postgres converte alguns tipos para JavaScript.
 * Vale para toda a aplicação: é importado pelo data-source.
 */

/**
 * BIGINT (valores em centavos) chega como texto e vira number. Um valor que o
 * JavaScript não representa com exatidão gera erro em vez de ser arredondado em silêncio.
 */
export function lerBigint(valor: string): number {
  const numero = Number(valor);
  if (!Number.isSafeInteger(numero)) {
    throw new RangeError(`Valor BIGINT fora do intervalo seguro: ${valor}`);
  }
  return numero;
}

pg.types.setTypeParser(pg.types.builtins.INT8, lerBigint);

// DATE continua como texto "2026-12-09". Convertê-lo para Date aplicaria fuso horário
// e poderia mudar o dia.
pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor);
