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

/** Aplica um molde de "#" aos dígitos, até onde eles forem: ("123", "###.###") → "123". */
function moldar(digitos: string, molde: string): string {
  let i = 0;
  let saida = "";
  for (const caractere of molde) {
    if (i >= digitos.length) break;
    saida += caractere === "#" ? digitos[i++] : caractere;
  }
  return saida;
}

/** "12345678909" → "123.456.789-09"; "11222333000181" → "11.222.333/0001-81". */
export function formatarDocumento(texto: string | null): string {
  const digitos = (texto ?? "").replace(/\D/g, "").slice(0, 14);
  return digitos.length <= 11
    ? moldar(digitos, "###.###.###-##")
    : moldar(digitos, "##.###.###/####-##");
}

/** "51999998888" → "(51) 99999-8888"; com 10 dígitos, "(51) 3333-4444". */
export function formatarTelefone(texto: string | null): string {
  const digitos = (texto ?? "").replace(/\D/g, "").slice(0, 11);
  return digitos.length <= 10
    ? moldar(digitos, "(##) ####-####")
    : moldar(digitos, "(##) #####-####");
}
