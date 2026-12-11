import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Os testes SEMPRE usam o banco descartável `prumo_test` (porta 5451),
 * nunca o banco de desenvolvimento: estes valores sobrescrevem qualquer variável do shell.
 */
const ambienteDeTeste = {
  NODE_ENV: "test",
  APP_ORIGIN: "http://localhost:5173",
  DB_HOST: "127.0.0.1",
  DB_PORT: process.env.TEST_DB_PORT ?? "5451",
  DB_NAME: "prumo_test",
  DB_USER: "prumo_test",
  DB_PASSWORD: "",
  // Anexos dos testes numa pasta temporária, nunca na pasta de verdade.
  ANEXOS_DIR: path.join(os.tmpdir(), "prumo-anexos-teste"),
  // Chave só de teste (32 bytes zerados): nunca usada fora dos testes.
  TOTP_CHAVE: Buffer.alloc(32).toString("base64"),
};
Object.assign(process.env, ambienteDeTeste);

export default defineConfig({
  // Testes usam o código-fonte do pacote shared, sem precisar compilá-lo antes.
  resolve: {
    alias: {
      "@prumo/shared": fileURLToPath(
        new URL("../../packages/shared/src/index.ts", import.meta.url),
      ),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    env: ambienteDeTeste,
    globalSetup: ["./src/test/preparar-banco.ts"],
    // Os testes de integração compartilham um banco: arquivos rodam em sequência.
    fileParallelism: false,
  },
});
