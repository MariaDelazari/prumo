/** Formato único de erro devolvido pela API. */
export interface RespostaErro {
  mensagem: string;
  requestId?: string;
  erros?: Array<{ campo: string; mensagem: string }>;
}
