import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from "typeorm";
import { Conta } from "../contas/conta.entity.ts";
import { FormaPagamento } from "../formas-pagamento/forma-pagamento.entity.ts";
import { Parcela } from "../lancamentos/parcela.entity.ts";

export const DIRECOES = ["entrada", "saida"] as const;
export type Direcao = (typeof DIRECOES)[number];

/** Por enquanto só baixas; transferências e ajustes entram nas próximas entregas. */
export const ORIGENS_MOVIMENTACAO = ["baixa"] as const;
export type OrigemMovimentacao = (typeof ORIGENS_MOVIMENTACAO)[number];

/**
 * Dinheiro entrando ou saindo de uma conta numa data. O saldo das contas vem só daqui.
 * Nunca é apagada: um estorno marca `anulada_em` e ela sai dos saldos, mas fica no histórico.
 */
@Entity("movimentacoes")
@Check("ck_movimentacoes_direcao", `"direcao" IN ('entrada', 'saida')`)
@Check("ck_movimentacoes_origem", `"origem" IN ('baixa')`)
@Check("ck_movimentacoes_valor", `"valor" > 0`)
@Check("ck_movimentacoes_baixa", `"origem" <> 'baixa' OR "parcela_id" IS NOT NULL`)
@Check("ck_movimentacoes_anulacao", `("anulada_em" IS NULL) = ("motivo_anulacao" IS NULL)`)
export class Movimentacao {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Conta, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "conta_id" })
  conta?: Conta;

  @Index()
  @Column({ type: "uuid" })
  contaId: string;

  @Column({ type: "date" })
  data: string;

  @Column({ type: "varchar", length: 10 })
  direcao: Direcao;

  /** Em centavos, sempre positivo: a direção diz se entra ou sai. */
  @Column({ type: "bigint" })
  valor: number;

  @Column({ type: "varchar", length: 20 })
  origem: OrigemMovimentacao;

  @ManyToOne(() => Parcela, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "parcela_id" })
  parcela?: Parcela;

  @Index()
  @Column({ type: "uuid", nullable: true })
  parcelaId: string | null;

  @ManyToOne(() => FormaPagamento, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "forma_pagamento_id" })
  formaPagamento?: FormaPagamento;

  @Index()
  @Column({ type: "uuid", nullable: true })
  formaPagamentoId: string | null;

  @Column({ type: "timestamptz", nullable: true })
  anuladaEm: Date | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  motivoAnulacao: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}
