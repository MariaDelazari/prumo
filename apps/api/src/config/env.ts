import { z } from "@prumo/shared";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().positive().default(3340),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "silent"]).default("info"),
  /** Endereço onde o frontend é aberto. Usado para recusar requisições de outras origens. */
  APP_ORIGIN: z.url(),
  /** Proxies confiáveis na frente da API (ex.: "1" atrás do Caddy). Define o IP real do cliente. */
  TRUST_PROXY: z.string().default("loopback"),

  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().default(""),
  /**
   * Opcional: usuário só de dados (sem poder mudar tabelas nem apagar o histórico) com que a
   * API roda. Sem ele, a API usa DB_USER. As migrations sempre usam DB_USER.
   * Criado com infra/usuario-app.sql.
   */
  DB_APP_USER: z.string().min(1).optional(),
  DB_APP_PASSWORD: z.string().optional(),

  /** Pasta onde ficam os anexos (fotos de recibo, PDFs). Em produção, um volume com backup. */
  ANEXOS_DIR: z.string().min(1).default("dados/anexos"),

  /**
   * Chave (32 bytes em base64) que cifra o segredo do 2FA no banco. Gere com
   * `openssl rand -base64 32`. Sem ela, o 2FA não pode ser ativado.
   */
  TOTP_CHAVE: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "precisa ter 32 bytes em base64.")
    .optional(),

  /** Envio de e-mail (recuperação de senha). Sem eles, o Prumo só não manda e-mail. */
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USUARIO: z.string().min(1).optional(),
  SMTP_SENHA: z.string().min(1).optional(),
  /** Quem aparece como remetente, ex.: "Prumo <voce@gmail.com>". */
  EMAIL_REMETENTE: z.string().min(1).optional(),
});

type Env = z.infer<typeof schema>;

/** Regras extras que só valem em produção. */
function problemasDeProducao(env: Env): string[] {
  const problemas: string[] = [];
  if (env.DB_PASSWORD.length < 16) problemas.push("DB_PASSWORD: use ao menos 16 caracteres.");
  if (env.DB_APP_USER && (env.DB_APP_PASSWORD ?? "").length < 16) {
    problemas.push("DB_APP_PASSWORD: use ao menos 16 caracteres.");
  }
  if (!env.APP_ORIGIN.startsWith("https://")) problemas.push("APP_ORIGIN: precisa ser HTTPS.");
  if (!env.TOTP_CHAVE) problemas.push("TOTP_CHAVE: obrigatória em produção (2FA).");
  return problemas;
}

/** Mostra apenas o nome da variável e o problema, nunca o valor. */
function encerrar(problemas: string[]): never {
  console.error(`Variáveis de ambiente inválidas:\n  - ${problemas.join("\n  - ")}`);
  process.exit(1);
}

function carregarEnv(): Env {
  // Variável vazia no .env (ex.: "SMTP_HOST=") vale como não informada.
  const informadas = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  const resultado = schema.safeParse(informadas);
  if (!resultado.success) {
    encerrar(resultado.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`));
  }

  const env = resultado.data;
  if (env.NODE_ENV === "production") {
    const problemas = problemasDeProducao(env);
    if (problemas.length > 0) encerrar(problemas);
  }
  return env;
}

export const env = carregarEnv();
export const emProducao = env.NODE_ENV === "production";
