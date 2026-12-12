import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from "typeorm";
import { Usuario } from "../auth/usuario.entity.ts";
import { Categoria } from "../categorias/categoria.entity.ts";

/** Limite de gasto de uma categoria principal de despesa num mês. */
@Entity("orcamentos")
@Unique("uq_orcamentos_mes", ["categoriaId", "competencia"])
@Check("ck_orcamentos_limite", `"limite" > 0`)
export class Orcamento {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @ManyToOne(() => Categoria, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "categoria_id" })
  categoria?: Relation<Categoria>;

  @Column({ type: "uuid" })
  categoriaId: string;

  /** Primeiro dia do mês. */
  @Column({ type: "date" })
  competencia: string;

  /** Em centavos. */
  @Column({ type: "bigint" })
  limite: number;
}
