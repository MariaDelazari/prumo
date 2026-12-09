import { DefaultNamingStrategy, type NamingStrategyInterface } from "typeorm";

function snakeCase(texto: string): string {
  return texto.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/**
 * Propriedades em camelCase no código viram colunas em snake_case no banco
 * (ex.: `criadoEm` → `criado_em`), sem precisar repetir `name` em cada coluna.
 */
export class SnakeNamingStrategy extends DefaultNamingStrategy implements NamingStrategyInterface {
  override columnName(
    propertyName: string,
    customName: string | undefined,
    prefixes: string[],
  ): string {
    return customName ?? snakeCase([...prefixes, propertyName].join("_"));
  }

  override relationName(propertyName: string): string {
    return snakeCase(propertyName);
  }

  override joinColumnName(relationName: string, referencedColumnName: string): string {
    return snakeCase(`${relationName}_${referencedColumnName}`);
  }
}
