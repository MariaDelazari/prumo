import { TIPOS_CONTA, type TipoConta } from "@prumo/shared";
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
import { Instituicao } from "../instituicoes/instituicao.entity.ts";

const TIPOS_SQL = TIPOS_CONTA.map((tipo) => `'${tipo}'`).join(", ");

@Entity("contas")
// Nome único sem diferenciar maiúsculas; o índice (sobre lower(nome)) é criado na migration.
@Index("uq_contas_nome", { synchronize: false })
@Check("ck_contas_tipo", `"tipo" IN (${TIPOS_SQL})`)
@Check("ck_contas_carteira_sem_instituicao", `"tipo" <> 'carteira' OR "instituicao_id" IS NULL`)
export class Conta {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "varchar", length: 100 })
  nome: string;

  @Column({ type: "varchar", length: 20 })
  tipo: TipoConta;

  @ManyToOne(() => Instituicao, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "instituicao_id" })
  instituicao?: Relation<Instituicao>;

  @Index()
  @Column({ type: "uuid", nullable: true })
  instituicaoId: string | null;

  /** Em centavos. */
  @Column({ type: "bigint" })
  saldoInicial: number;

  @Column({ type: "date" })
  dataSaldoInicial: string;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
