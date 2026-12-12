import {
  CLASSIFICACOES_LANCAMENTO,
  type ClassificacaoLancamento,
  NATUREZAS_LANCAMENTO,
  type NaturezaLancamento,
} from "@prumo/shared";
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
  type Relation,
} from "typeorm";
import { Usuario } from "../auth/usuario.entity.ts";
import { Categoria } from "../categorias/categoria.entity.ts";
import { FormaPagamento } from "../formas-pagamento/forma-pagamento.entity.ts";
import { Pessoa } from "../pessoas/pessoa.entity.ts";
import { Recorrencia } from "../recorrencias/recorrencia.entity.ts";
import { Parcela } from "./parcela.entity.ts";

const emSql = (valores: readonly string[]) => valores.map((v) => `'${v}'`).join(", ");

/** O fato financeiro ("comprei", "vou receber"). O quanto vence e quando fica nas parcelas. */
@Entity("lancamentos")
@Check("ck_lancamentos_natureza", `"natureza" IN (${emSql(NATUREZAS_LANCAMENTO)})`)
@Check("ck_lancamentos_classificacao", `"classificacao" IN (${emSql(CLASSIFICACOES_LANCAMENTO)})`)
@Check("ck_lancamentos_valor", `"valor_total" > 0`)
@Check("ck_lancamentos_cancelamento", `("cancelado_em" IS NULL) = ("motivo_cancelamento" IS NULL)`)
// Despesa e receita têm categoria e classificação; empréstimo tem pessoa e valor emprestado
// (o total das parcelas é o que volta, com os juros).
@Check(
  "ck_lancamentos_tipo",
  `("natureza" IN ('despesa', 'receita') AND "categoria_id" IS NOT NULL AND "classificacao" IS NOT NULL AND "valor_emprestado" IS NULL) OR ("natureza" IN ('emprestimo_concedido', 'emprestimo_tomado') AND "categoria_id" IS NULL AND "classificacao" IS NULL AND "pessoa_id" IS NOT NULL AND "valor_emprestado" > 0 AND "valor_emprestado" <= "valor_total")`,
)
// Só o empréstimo que você concedeu pode ser dado como perdido (a pessoa não vai pagar).
@Check(
  "ck_lancamentos_perda",
  `("perdido_em" IS NULL AND "valor_perdido" IS NULL AND "motivo_perda" IS NULL) OR ("perdido_em" IS NOT NULL AND "valor_perdido" >= 0 AND "motivo_perda" IS NOT NULL AND "natureza" = 'emprestimo_concedido')`,
)
// No cartão de crédito, só despesa.
@Check("ck_lancamentos_cartao", `"cartao_id" IS NULL OR "natureza" = 'despesa'`)
@Check(
  "ck_lancamentos_recorrencia",
  `("recorrencia_id" IS NULL) = ("competencia_recorrencia" IS NULL)`,
)
// Uma ocorrência por data em cada recorrência: gerar duas vezes não duplica.
@Unique("uq_lancamentos_recorrencia", ["recorrenciaId", "competenciaRecorrencia"])
export class Lancamento {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "varchar", length: 20 })
  natureza: NaturezaLancamento;

  @Column({ type: "varchar", length: 150 })
  descricao: string;

  /** Competência: quando a compra ou o ganho aconteceu. */
  @Index()
  @Column({ type: "date" })
  data: string;

  @ManyToOne(() => Categoria, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "categoria_id" })
  categoria?: Relation<Categoria>;

  @Index()
  @Column({ type: "uuid", nullable: true })
  categoriaId: string | null;

  @ManyToOne(() => Pessoa, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "pessoa_id" })
  pessoa?: Relation<Pessoa>;

  @Index()
  @Column({ type: "uuid", nullable: true })
  pessoaId: string | null;

  @Column({ type: "varchar", length: 10, nullable: true })
  classificacao: ClassificacaoLancamento | null;

  @Column({ type: "varchar", length: 1000, nullable: true })
  observacao: string | null;

  /** Em centavos: soma das parcelas. */
  @Column({ type: "bigint" })
  valorTotal: number;

  /** Só no empréstimo: quanto foi emprestado. O que passa disso no total são juros. */
  @Column({ type: "bigint", nullable: true })
  valorEmprestado: number | null;

  @Column({ type: "timestamptz", nullable: true })
  canceladoEm: Date | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  motivoCancelamento: string | null;

  /** Empréstimo dado como perdido: o dia, quanto do emprestado não volta e por quê. */
  @Column({ type: "date", nullable: true })
  perdidoEm: string | null;

  @Column({ type: "bigint", nullable: true })
  valorPerdido: number | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  motivoPerda: string | null;

  @ManyToOne(() => Recorrencia, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "recorrencia_id" })
  recorrencia?: Relation<Recorrencia>;

  /** Só nos gerados por uma recorrência. */
  @Column({ type: "uuid", nullable: true })
  recorrenciaId: string | null;

  /** Data da ocorrência que gerou este lançamento. */
  @Column({ type: "date", nullable: true })
  competenciaRecorrencia: string | null;

  @ManyToOne(() => FormaPagamento, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "cartao_id" })
  cartao?: Relation<FormaPagamento>;

  /** Compra no cartão de crédito (forma do tipo crédito): as parcelas vão para as faturas. */
  @Index()
  @Column({ type: "uuid", nullable: true })
  cartaoId: string | null;

  /** Sobe a cada alteração: impede que duas abas sobrescrevam uma à outra. */
  @Column({ type: "int", default: 1 })
  versao: number;

  @OneToMany(() => Parcela, (parcela) => parcela.lancamento)
  parcelas?: Relation<Parcela[]>;

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadoEm: Date;
}
