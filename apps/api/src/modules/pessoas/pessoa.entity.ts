import { RELACIONAMENTOS, type Relacionamento, TIPOS_PESSOA, type TipoPessoa } from "@prumo/shared";
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm";

const emSql = (valores: readonly string[]) => valores.map((v) => `'${v}'`).join(", ");

@Entity("pessoas")
@Check("ck_pessoas_tipo", `"tipo" IN (${emSql(TIPOS_PESSOA)})`)
@Check(
  "ck_pessoas_relacionamentos",
  `cardinality("relacionamentos") > 0 AND "relacionamentos" <@ ARRAY[${emSql(RELACIONAMENTOS)}]::varchar[]`,
)
export class Pessoa {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 10 })
  tipo: TipoPessoa;

  @Column({ type: "varchar", length: 150 })
  nome: string;

  /** CPF ou CNPJ, só números. Um mesmo documento não se repete (evita cadastro duplicado). */
  @Index("uq_pessoas_documento", { unique: true })
  @Column({ type: "varchar", length: 14, nullable: true })
  documento: string | null;

  @Column({ type: "varchar", length: 20, array: true })
  relacionamentos: Relacionamento[];

  @Column({ type: "varchar", length: 11, nullable: true })
  telefone: string | null;

  @Column({ type: "varchar", length: 254, nullable: true })
  email: string | null;

  @Column({ type: "varchar", length: 1000, nullable: true })
  observacao: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
