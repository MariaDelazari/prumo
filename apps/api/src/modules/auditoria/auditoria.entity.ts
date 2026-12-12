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

/** Quem fez o quê e quando, com o antes e o depois. Só recebe inserções. */
@Entity("auditoria")
@Index(["entidade", "entidadeId"])
export class Auditoria {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "varchar", length: 40 })
  entidade: string;

  @Column({ type: "uuid" })
  entidadeId: string;

  @Column({ type: "varchar", length: 40 })
  acao: string;

  @Column({ type: "jsonb", nullable: true })
  antes: object | null;

  @Column({ type: "jsonb", nullable: true })
  depois: object | null;

  @Column({ type: "varchar", length: 64, nullable: true })
  requestId: string | null;

  @Column({ type: "varchar", length: 64, nullable: true })
  ip: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}
