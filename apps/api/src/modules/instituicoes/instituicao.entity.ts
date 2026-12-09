import { Column, CreateDateColumn, Entity, Index, PrimaryColumn, UpdateDateColumn } from "typeorm";

@Entity("instituicoes")
// Nome único sem diferenciar maiúsculas; o índice (sobre lower(nome)) é criado na migration.
@Index("uq_instituicoes_nome", { synchronize: false })
export class Instituicao {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 100 })
  nome: string;

  /** Código ISPB do Banco Central; null para instituições fora da lista oficial. */
  @Column({ type: "char", length: 8, nullable: true })
  ispb: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
