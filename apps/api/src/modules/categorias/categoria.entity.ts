import { TIPOS_CATEGORIA, type TipoCategoria } from "@prumo/shared";
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm";

const TIPOS_SQL = TIPOS_CATEGORIA.map((tipo) => `'${tipo}'`).join(", ");

@Entity("categorias")
// Nome único dentro do mesmo tipo e da mesma categoria mãe, sem diferenciar maiúsculas.
// O índice (sobre lower(nome), com NULLS NOT DISTINCT) é criado na migration.
@Index("uq_categorias_nome", { synchronize: false })
@Check("ck_categorias_tipo", `"tipo" IN (${TIPOS_SQL})`)
@Check("ck_categorias_pai_diferente", `"pai_id" <> "id"`)
export class Categoria {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 60 })
  nome: string;

  @Column({ type: "varchar", length: 10 })
  tipo: TipoCategoria;

  @ManyToOne(() => Categoria, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "pai_id" })
  pai?: Categoria;

  @Index()
  @Column({ type: "uuid", nullable: true })
  paiId: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
