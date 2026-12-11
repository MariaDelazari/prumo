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
  DB_PASSWORD: z.string(),

  /** Pasta onde ficam os anexos (fotos de recibo, PDFs). Em produção, um volume com backup. */
  ANEXOS_DIR: z.string().min(1).default("dados/anexos"),
});

type Env = z.infer<typeof schema>;

/** Regras extras que só valem em produção. */
function problemasDeProducao(env: Env): string[] {
  const problemas: string[] = [];
  if (env.DB_PASSWORD.length < 16) problemas.push("DB_PASSWORD: use ao menos 16 caracteres.");
  if (!env.APP_ORIGIN.startsWith("https://")) problemas.push("APP_ORIGIN: precisa ser HTTPS.");
  return problemas;
}

/** Mostra apenas o nome da variável e o problema, nunca o valor. */
function encerrar(problemas: string[]): never {
  console.error(`Variáveis de ambiente inválidas:\n  - ${problemas.join("\n  - ")}`);
  process.exit(1);
}

function carregarEnv(): Env {
  const resultado = schema.safeParse(process.env);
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
