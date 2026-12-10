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
  UpdateDateColumn,
} from "typeorm";
import { Categoria } from "../categorias/categoria.entity.ts";
import { Pessoa } from "../pessoas/pessoa.entity.ts";
import { Parcela } from "./parcela.entity.ts";

const emSql = (valores: readonly string[]) => valores.map((v) => `'${v}'`).join(", ");

/** O fato financeiro ("comprei", "vou receber"). O quanto vence e quando fica nas parcelas. */
@Entity("lancamentos")
@Check("ck_lancamentos_natureza", `"natureza" IN (${emSql(NATUREZAS_LANCAMENTO)})`)
@Check("ck_lancamentos_classificacao", `"classificacao" IN (${emSql(CLASSIFICACOES_LANCAMENTO)})`)
@Check("ck_lancamentos_valor", `"valor_total" > 0`)
@Check("ck_lancamentos_cancelamento", `("cancelado_em" IS NULL) = ("motivo_cancelamento" IS NULL)`)
export class Lancamento {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 10 })
  natureza: NaturezaLancamento;

  @Column({ type: "varchar", length: 150 })
  descricao: string;

  /** Competência: quando a compra ou o ganho aconteceu. */
  @Index()
  @Column({ type: "date" })
  data: string;

  @ManyToOne(() => Categoria, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "categoria_id" })
  categoria?: Categoria;

  @Index()
  @Column({ type: "uuid" })
  categoriaId: string;

  @ManyToOne(() => Pessoa, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "pessoa_id" })
  pessoa?: Pessoa;

  @Index()
  @Column({ type: "uuid", nullable: true })
  pessoaId: string | null;

  @Column({ type: "varchar", length: 10 })
  classificacao: ClassificacaoLancamento;

  @Column({ type: "varchar", length: 1000, nullable: true })
  observacao: string | null;

  /** Em centavos: soma das parcelas. */
  @Column({ type: "bigint" })
  valorTotal: number;

  @Column({ type: "timestamptz", nullable: true })
  canceladoEm: Date | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  motivoCancelamento: string | null;

  /** Sobe a cada alteração: impede que duas abas sobrescrevam uma à outra. */
  @Column({ type: "int", default: 1 })
  versao: number;

  @OneToMany(() => Parcela, (parcela) => parcela.lancamento)
  parcelas?: Parcela[];

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadoEm: Date;
}
