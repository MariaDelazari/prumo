/**
 * Bancos da lista oficial do Banco Central e seus logos (pacote logos-bancos-br).
 * Os logos são servidos pelo próprio Prumo: nenhum serviço externo fica sabendo
 * quais bancos você usa.
 */

// Cada PNG vira um arquivo do build; o navegador só baixa os que aparecem na tela.
const LOGOS = import.meta.glob<string>("@logos-bancos/*.png", {
  query: "?url",
  import: "default",
  eager: true,
});

/** ISPB → URL do logo. O nome de cada arquivo é o próprio ISPB: "18236120.png". */
const LOGO_POR_ISPB = new Map(
  Object.entries(LOGOS).map(([caminho, url]) => [caminho.slice(-12, -4), url]),
);

export function logoDoBanco(ispb: string | null | undefined): string | undefined {
  return ispb ? LOGO_POR_ISPB.get(ispb) : undefined;
}

export interface BancoOficial {
  ispb: string;
  /** Número do banco (ex.: "260"), quando existe. */
  compe: string | null;
  nome: string;
}

/** Lista completa (~460 instituições). Carregada só quando alguém abre o cadastro. */
export async function carregarBancos(): Promise<BancoOficial[]> {
  const { default: dados } = await import("logos-bancos-br/data/bancos.json");
  return dados.banks
    .map((banco) => ({
      ispb: banco.ispb,
      compe: banco.compe || null,
      // Nem todo banco tem nome curto; nesse caso, usa o nome oficial completo.
      nome: banco.displayName ?? banco.name,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
