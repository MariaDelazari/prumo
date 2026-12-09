import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Usa o código-fonte do pacote shared diretamente (sem precisar compilá-lo).
    alias: {
      "@prumo/shared": fileURLToPath(
        new URL("../../packages/shared/src/index.ts", import.meta.url),
      ),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Frontend e API no mesmo endereço: o cookie de sessão funciona sem CORS.
    proxy: { "/api": "http://127.0.0.1:3340" },
  },
});
