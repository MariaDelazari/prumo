const REAIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 123456 → "R$ 1.234,56". */
export function formatarReais(centavos: number): string {
  return REAIS.format(centavos / 100);
}

/** "2026-12-01" → "01/12/2026". Feito com texto, sem Date, para o fuso não mudar o dia. */
export function formatarData(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Data de hoje no fuso do navegador, no formato da API: "2026-12-09". */
export function hoje(): string {
  return new Date().toLocaleDateString("sv-SE");
}
