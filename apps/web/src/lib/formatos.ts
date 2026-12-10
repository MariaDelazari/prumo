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

/** Soma dias a uma data da API ("2026-12-09", 7 → "2026-12-16"), sem fuso no caminho. */
export function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** Dias de `de` até `ate` (negativo se `ate` vem antes). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);
}

/** "2026-12" → "Dezembro de 2026". */
export function nomeMes(mes: string): string {
  const [ano, numero] = mes.split("-").map(Number) as [number, number];
  const nome = new Date(ano, numero - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

/** Primeiro e último dia do mês, no formato da API. */
export function periodoDoMes(mes: string): { de: string; ate: string } {
  const [ano, numero] = mes.split("-").map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${ultimo}` };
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
