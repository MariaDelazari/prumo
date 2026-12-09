/**
 * Erro de negócio com mensagem segura para o usuário final.
 * Qualquer outro erro é tratado como interno: o cliente recebe uma mensagem
 * genérica e os detalhes vão apenas para o log.
 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "AppError";
  }
}
