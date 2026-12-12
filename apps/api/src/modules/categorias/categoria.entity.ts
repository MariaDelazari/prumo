import {
  type CorCategoria,
  type IconeCategoria,
  TIPOS_CATEGORIA,
  type TipoCategoria,
} from "@prumo/shared";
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
  type Relation,
} from "typeorm";
import { Usuario } from "../auth/usuario.entity.ts";

const TIPOS_SQL = TIPOS_CATEGORIA.map((tipo) => `'${tipo}'`).join(", ");

@Entity("categorias")
// Nome único dentro do mesmo tipo e da mesma categoria mãe, sem diferenciar maiúsculas.
// O índice (sobre lower(nome), com NULLS NOT DISTINCT) é criado na migration.
@Index("uq_categorias_nome", { synchronize: false })
@Check("ck_categorias_tipo", `"tipo" IN (${TIPOS_SQL})`)
@Check("ck_categorias_pai_diferente", `"pai_id" <> "id"`)
// Principais têm ícone e cor; subcategorias usam os da mãe.
@Check(
  "ck_categorias_icone_cor",
  `("pai_id" IS NULL) = ("icone" IS NOT NULL AND "cor" IS NOT NULL) AND ("icone" IS NULL) = ("cor" IS NULL)`,
)
export class Categoria {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "varchar", length: 60 })
  nome: string;

  @Column({ type: "varchar", length: 10 })
  tipo: TipoCategoria;

  @ManyToOne(() => Categoria, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "pai_id" })
  pai?: Relation<Categoria>;

  @Index()
  @Column({ type: "uuid", nullable: true })
  paiId: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  icone: IconeCategoria | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  cor: CorCategoria | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
