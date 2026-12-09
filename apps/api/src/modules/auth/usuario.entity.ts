import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";

@Entity("usuarios")
export class Usuario {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  /** Sempre gravado em minúsculas (normalizado pelo schema de entrada). */
  @Column({ type: "varchar", length: 254, unique: true })
  email: string;

  @Column({ type: "text" })
  senhaHash: string;

  @Column({ type: "boolean", default: true })
  ativo: boolean;

  /** Falhas de login consecutivas; zera no login bem-sucedido. */
  @Column({ type: "integer", default: 0 })
  tentativasFalhas: number;

  @Column({ type: "timestamptz", nullable: true })
  bloqueadoAte: Date | null;

  @Column({ type: "timestamptz", default: () => "now()" })
  senhaAlteradaEm: Date;

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadoEm: Date;
}
