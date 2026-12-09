import type { z } from "@prumo/shared";
import type { FormInstance } from "antd";

/**
 * Valida os valores do formulário com o mesmo schema da API.
 * Se houver erro, mostra a mensagem em cada campo e devolve null.
 */
export function validarFormulario<T>(
  form: FormInstance,
  schema: z.ZodType<T>,
  valores: unknown,
): T | null {
  const resultado = schema.safeParse(valores);
  if (resultado.success) return resultado.data;

  form.setFields(
    resultado.error.issues.map((issue) => ({
      name: issue.path as (string | number)[],
      errors: [issue.message],
    })),
  );
  return null;
}
