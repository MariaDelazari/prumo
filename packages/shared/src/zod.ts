import { z } from "zod";

// Mensagens de validação padrão em português, iguais no frontend e na API.
z.config(z.locales.pt());

export { z };
