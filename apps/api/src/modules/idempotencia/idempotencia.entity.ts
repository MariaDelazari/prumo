import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from "typeorm";
import { Usuario } from "../auth/usuario.entity.ts";

/** Uma operação por chave: repetir a mesma requisição devolve a resposta já dada. */
@Entity("idempotencia")
@Unique("uq_idempotencia_chave", ["usuarioId", "chave"])
export class Idempotencia {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "CASCADE" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "uuid" })
  chave: string;

  @Column({ type: "varchar", length: 100 })
  rota: string;

  /** SHA-256 do corpo: a mesma chave com outro conteúdo é recusada. */
  @Column({ type: "char", length: 64 })
  hashCorpo: string;

  @Column({ type: "smallint", nullable: true })
  status: number | null;

  @Column({ type: "jsonb", nullable: true })
  resposta: unknown;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}
