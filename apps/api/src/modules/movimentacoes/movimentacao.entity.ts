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
import { Fatura } from "../cartoes/fatura.entity.ts";
import { Conta } from "../contas/conta.entity.ts";
import { FormaPagamento } from "../formas-pagamento/forma-pagamento.entity.ts";
import { Lancamento } from "../lancamentos/lancamento.entity.ts";
import { Parcela } from "../lancamentos/parcela.entity.ts";
import { Transferencia } from "../transferencias/transferencia.entity.ts";

export const DIRECOES = ["entrada", "saida"] as const;
export type Direcao = (typeof DIRECOES)[number];

export const ORIGENS_MOVIMENTACAO = [
  "baixa",
  "transferencia",
  "ajuste",
  "emprestimo",
  "fatura",
] as const;
export type OrigemMovimentacao = (typeof ORIGENS_MOVIMENTACAO)[number];

/**
 * Dinheiro entrando ou saindo de uma conta numa data. O saldo das contas vem só daqui.
 * Nunca é apagada: um estorno marca `anulada_em` e ela sai dos saldos, mas fica no histórico.
 */
@Entity("movimentacoes")
// Uma transação do extrato do banco (OFX) entra uma vez só em cada conta.
@Index("uq_movimentacoes_id_externo", ["contaId", "idExterno"], {
  unique: true,
  where: `"id_externo" IS NOT NULL`,
})
@Check("ck_movimentacoes_direcao", `"direcao" IN ('entrada', 'saida')`)
@Check(
  "ck_movimentacoes_origem",
  `"origem" IN ('baixa', 'transferencia', 'ajuste', 'emprestimo', 'fatura')`,
)
@Check("ck_movimentacoes_valor", `"valor" > 0`)
// Cada origem tem exatamente o seu vínculo: a baixa, a parcela; a transferência, a
// transferência; o ajuste, nenhum vínculo, mas sempre uma justificativa; o empréstimo (o
// dinheiro que sai ou entra quando ele é feito), o lançamento; o pagamento de fatura, a fatura.
@Check(
  "ck_movimentacoes_vinculo",
  `("origem" = 'baixa' AND "parcela_id" IS NOT NULL AND "transferencia_id" IS NULL) OR ("origem" = 'transferencia' AND "transferencia_id" IS NOT NULL AND "parcela_id" IS NULL) OR ("origem" = 'ajuste' AND "justificativa" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL) OR ("origem" = 'emprestimo' AND "lancamento_id" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL) OR ("origem" = 'fatura' AND "fatura_id" IS NOT NULL AND "parcela_id" IS NULL AND "transferencia_id" IS NULL AND "lancamento_id" IS NULL)`,
)
@Check("ck_movimentacoes_anulacao", `("anulada_em" IS NULL) = ("motivo_anulacao" IS NULL)`)
export class Movimentacao {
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
  @JoinColumn({ name: "conta_id" })
  conta?: Relation<Conta>;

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
  parcela?: Relation<Parcela>;

  @Index()
  @Column({ type: "uuid", nullable: true })
  parcelaId: string | null;

  @ManyToOne(() => Lancamento, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "lancamento_id" })
  lancamento?: Relation<Lancamento>;

  /** Só no empréstimo: o lançamento do empréstimo que moveu o dinheiro. */
  @Index()
  @Column({ type: "uuid", nullable: true })
  lancamentoId: string | null;

  @ManyToOne(() => Fatura, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "fatura_id" })
  fatura?: Relation<Fatura>;

  /** Só no pagamento de fatura de cartão. */
  @Index()
  @Column({ type: "uuid", nullable: true })
  faturaId: string | null;

  @ManyToOne(() => Transferencia, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "transferencia_id" })
  transferencia?: Relation<Transferencia>;

  @Index()
  @Column({ type: "uuid", nullable: true })
  transferenciaId: string | null;

  @ManyToOne(() => FormaPagamento, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "forma_pagamento_id" })
  formaPagamento?: Relation<FormaPagamento>;

  @Index()
  @Column({ type: "uuid", nullable: true })
  formaPagamentoId: string | null;

  /** Só nos ajustes: por que o saldo foi corrigido. */
  @Column({ type: "varchar", length: 500, nullable: true })
  justificativa: string | null;

  @Column({ type: "timestamptz", nullable: true })
  anuladaEm: Date | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  motivoAnulacao: string | null;

  /** Identificador da transação no extrato do banco (FITID do OFX), quando veio de lá. */
  @Column({ type: "varchar", length: 255, nullable: true })
  idExterno: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}
