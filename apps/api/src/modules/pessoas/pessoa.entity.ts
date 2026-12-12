import {
  type DetalhesPix,
  type Endereco,
  RELACIONAMENTOS,
  type Relacionamento,
  TIPOS_PESSOA,
  type TipoPessoa,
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

const emSql = (valores: readonly string[]) => valores.map((v) => `'${v}'`).join(", ");

@Entity("pessoas")
@Index("uq_pessoas_documento", ["usuarioId", "documento"], { unique: true })
@Check("ck_pessoas_tipo", `"tipo" IN (${emSql(TIPOS_PESSOA)})`)
@Check(
  "ck_pessoas_relacionamentos",
  `cardinality("relacionamentos") > 0 AND "relacionamentos" <@ ARRAY[${emSql(RELACIONAMENTOS)}]::varchar[]`,
)
export class Pessoa {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "varchar", length: 10 })
  tipo: TipoPessoa;

  @Column({ type: "varchar", length: 150 })
  nome: string;

  /** CPF ou CNPJ, só números. Para o mesmo usuário, não se repete (evita cadastro duplicado). */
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

  /** CEP, rua, número, complemento, bairro, cidade e UF (tudo opcional). */
  @Column({ type: "jsonb", nullable: true })
  endereco: Endereco | null;

  /** Chave PIX da pessoa (tipo e chave), para pagar ou cobrar. */
  @Column({ type: "jsonb", nullable: true })
  pix: DetalhesPix | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
