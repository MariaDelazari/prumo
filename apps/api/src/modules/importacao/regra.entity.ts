import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from "typeorm";
import { Usuario } from "../auth/usuario.entity.ts";
import { Categoria } from "../categorias/categoria.entity.ts";

/** "Se a descrição do extrato contém UBER, a categoria é Transporte." */
@Entity("regras_importacao")
@Index("uq_regras_importacao_texto", ["usuarioId", "texto"], { unique: true })
export class RegraImportacao {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "CASCADE" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  @Column({ type: "uuid" })
  usuarioId: string;

  /** Guardado já normalizado (minúsculas, sem acentos), para comparar direto. */
  @Column({ type: "varchar", length: 60 })
  texto: string;

  /** Excluir a categoria leva a regra junto. */
  @ManyToOne(() => Categoria, { onDelete: "CASCADE" })
  @JoinColumn({ name: "categoria_id" })
  categoria?: Relation<Categoria>;

  @Column({ type: "uuid" })
  categoriaId: string;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}
