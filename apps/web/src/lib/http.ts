import type { RespostaErro } from "@prumo/shared";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly erros: RespostaErro["erros"] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Opcoes {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  corpo?: unknown;
}

/** Chama a API do Prumo. O cookie de sessão vai automaticamente (mesmo domínio). */
export async function api<T>(caminho: string, { method = "GET", corpo }: Opcoes = {}): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`/api${caminho}`, {
      method,
      headers: corpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ApiError(0, "Sem conexão com o servidor. Verifique sua internet.");
  }

  if (resposta.status === 204) return undefined as T;

  const dados: unknown = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = (dados ?? {}) as Partial<RespostaErro>;
    throw new ApiError(
      resposta.status,
      erro.mensagem ?? "Não foi possível concluir a operação. Tente novamente.",
      erro.erros,
    );
  }
  return dados as T;
}
