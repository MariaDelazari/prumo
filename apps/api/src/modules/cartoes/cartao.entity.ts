import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm";
import { Conta } from "../contas/conta.entity.ts";
import { Instituicao } from "../instituicoes/instituicao.entity.ts";

/** Cartão de crédito: as compras vão para as faturas, pagas por uma conta. */
@Entity("cartoes")
@Check("ck_cartoes_final", `"final" IS NULL OR "final" ~ '^[0-9]{4}$'`)
@Check("ck_cartoes_limite", `"limite" IS NULL OR "limite" > 0`)
@Check("ck_cartoes_dias", `"dia_fechamento" BETWEEN 1 AND 31 AND "dia_vencimento" BETWEEN 1 AND 31`)
export class Cartao {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 60 })
  nome: string;

  @ManyToOne(() => Instituicao, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "instituicao_id" })
  instituicao?: Instituicao;

  @Column({ type: "uuid", nullable: true })
  instituicaoId: string | null;

  /** Os 4 últimos números. */
  @Column({ type: "char", length: 4, nullable: true })
  final: string | null;

  /** Em centavos. */
  @Column({ type: "bigint", nullable: true })
  limite: number | null;

  @Column({ type: "smallint" })
  diaFechamento: number;

  @Column({ type: "smallint" })
  diaVencimento: number;

  @ManyToOne(() => Conta, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "conta_pagamento_id" })
  contaPagamento?: Conta;

  @Column({ type: "uuid", nullable: true })
  contaPagamentoId: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadoEm: Date;
}
