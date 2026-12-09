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
import { Usuario } from "./usuario.entity.ts";

@Entity("sessoes")
export class Sessao {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn()
  usuario: Relation<Usuario>;

  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  /** SHA-256 do token do cookie. O token em si nunca é gravado. */
  @Column({ type: "char", length: 64, unique: true })
  tokenHash: string;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @Column({ type: "timestamptz" })
  ultimoUsoEm: Date;

  /** Limite absoluto: depois dele é preciso entrar de novo, mesmo com uso contínuo. */
  @Column({ type: "timestamptz" })
  expiraEm: Date;

  @Column({ type: "varchar", length: 64, nullable: true })
  ip: string | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  userAgent: string | null;
}
