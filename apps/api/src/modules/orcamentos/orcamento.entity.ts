import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import { Categoria } from "../categorias/categoria.entity.ts";

/** Limite de gasto de uma categoria principal de despesa num mês. */
@Entity("orcamentos")
@Unique("uq_orcamentos_mes", ["categoriaId", "competencia"])
@Check("ck_orcamentos_limite", `"limite" > 0`)
export class Orcamento {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Categoria, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "categoria_id" })
  categoria?: Categoria;

  @Column({ type: "uuid" })
  categoriaId: string;

  /** Primeiro dia do mês. */
  @Column({ type: "date" })
  competencia: string;

  /** Em centavos. */
  @Column({ type: "bigint" })
  limite: number;
}
