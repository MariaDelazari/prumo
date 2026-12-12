import {
  type FormaPagamentoInput,
  TIPOS_FORMA_PAGAMENTO,
  type TipoFormaPagamento,
  USOS_FORMA_PAGAMENTO,
  type UsoFormaPagamento,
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
import { Conta } from "../contas/conta.entity.ts";

const emSql = (valores: readonly string[]) => valores.map((v) => `'${v}'`).join(", ");

@Entity("formas_pagamento")
// Nome único sem diferenciar maiúsculas; o índice (sobre lower(nome)) é criado na migration.
@Index("uq_formas_pagamento_nome", { synchronize: false })
@Check("ck_formas_pagamento_tipo", `"tipo" IN (${emSql(TIPOS_FORMA_PAGAMENTO)})`)
@Check("ck_formas_pagamento_uso", `"uso" IN (${emSql(USOS_FORMA_PAGAMENTO)})`)
// Toda forma passa por uma conta; no cartão de crédito, é a conta que paga a fatura.
@Check("ck_formas_pagamento_conta", `"conta_id" IS NOT NULL`)
export class FormaPagamento {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "varchar", length: 60 })
  nome: string;

  @Column({ type: "varchar", length: 20 })
  tipo: TipoFormaPagamento;

  @Column({ type: "varchar", length: 15 })
  uso: UsoFormaPagamento;

  @ManyToOne(() => Conta, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "conta_id" })
  conta?: Relation<Conta>;

  @Index()
  @Column({ type: "uuid" })
  contaId: string;

  /** Dados próprios do tipo (chave PIX, dados do boleto), validados pelo schema compartilhado. */
  @Column({ type: "jsonb" })
  detalhes: FormaPagamentoInput["detalhes"];

  @Column({ type: "varchar", length: 500, nullable: true })
  observacao: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
