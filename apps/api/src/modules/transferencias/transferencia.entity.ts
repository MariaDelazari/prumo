import {
  Check,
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
import { Conta } from "../contas/conta.entity.ts";

/**
 * Dinheiro passando de uma conta para outra. Gera duas movimentações (saída e entrada)
 * na mesma transação. Não é receita nem despesa. Para corrigir, estorna e refaz.
 */
@Entity("transferencias")
@Check("ck_transferencias_contas", `"conta_origem_id" <> "conta_destino_id"`)
@Check("ck_transferencias_valor", `"valor" > 0`)
@Check("ck_transferencias_anulacao", `("anulada_em" IS NULL) = ("motivo_anulacao" IS NULL)`)
export class Transferencia {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @ManyToOne(() => Conta, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "conta_origem_id" })
  contaOrigem?: Relation<Conta>;

  @Index()
  @Column({ type: "uuid" })
  contaOrigemId: string;

  @ManyToOne(() => Conta, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "conta_destino_id" })
  contaDestino?: Relation<Conta>;

  @Index()
  @Column({ type: "uuid" })
  contaDestinoId: string;

  @Index()
  @Column({ type: "date" })
  data: string;

  /** Em centavos. */
  @Column({ type: "bigint" })
  valor: number;

  @Column({ type: "varchar", length: 150, nullable: true })
  descricao: string | null;

  @Column({ type: "timestamptz", nullable: true })
  anuladaEm: Date | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  motivoAnulacao: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}
