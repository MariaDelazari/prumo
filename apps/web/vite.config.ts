import react from "@vitejs/plugin-react";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Pasta dos logos de bancos do pacote logos-bancos-br (PNGs 256×256, um por ISPB).
const pastaLogos = path.join(
  path.dirname(createRequire(import.meta.url).resolve("logos-bancos-br/package.json")),
  "logos/png",
);

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Usa o código-fonte do pacote shared diretamente (sem precisar compilá-lo).
    alias: {
      "@prumo/shared": fileURLToPath(
        new URL("../../packages/shared/src/index.ts", import.meta.url),
      ),
      "@logos-bancos": pastaLogos,
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Frontend e API no mesmo endereço: o cookie de sessão funciona sem CORS.
    proxy: { "/api": "http://127.0.0.1:3340" },
  },
});
