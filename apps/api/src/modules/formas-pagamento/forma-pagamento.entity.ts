import { TIPOS_FORMA_PAGAMENTO, type TipoFormaPagamento } from "@prumo/shared";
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
} from "typeorm";
import { Conta } from "../contas/conta.entity.ts";

const TIPOS_SQL = TIPOS_FORMA_PAGAMENTO.map((tipo) => `'${tipo}'`).join(", ");

@Entity("formas_pagamento")
// Nome único sem diferenciar maiúsculas; o índice (sobre lower(nome)) é criado na migration.
@Index("uq_formas_pagamento_nome", { synchronize: false })
@Check("ck_formas_pagamento_tipo", `"tipo" IN (${TIPOS_SQL})`)
@Check("ck_formas_pagamento_credito_sem_conta", `"tipo" <> 'credito' OR "conta_id" IS NULL`)
export class FormaPagamento {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 60 })
  nome: string;

  @Column({ type: "varchar", length: 20 })
  tipo: TipoFormaPagamento;

  @ManyToOne(() => Conta, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "conta_id" })
  conta?: Conta;

  @Index()
  @Column({ type: "uuid", nullable: true })
  contaId: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
