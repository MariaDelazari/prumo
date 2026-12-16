import {
  CLASSIFICACOES_LANCAMENTO,
  type ClassificacaoLancamento,
  FREQUENCIAS_RECORRENCIA,
  type FrequenciaRecorrencia,
  NATUREZAS_RESULTADO,
  type NaturezaResultado,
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
import { Categoria } from "../categorias/categoria.entity.ts";
import { Pessoa } from "../pessoas/pessoa.entity.ts";

const emSql = (valores: readonly string[]) => valores.map((v) => `'${v}'`).join(", ");

/**
 * Regra de uma conta que se repete (aluguel, salário). Gera lançamentos comuns, um por
 * ocorrência, alguns meses à frente; o índice único nos lançamentos impede duplicar.
 */
@Entity("recorrencias")
@Check("ck_recorrencias_natureza", `"natureza" IN (${emSql(NATUREZAS_RESULTADO)})`)
@Check("ck_recorrencias_classificacao", `"classificacao" IN (${emSql(CLASSIFICACOES_LANCAMENTO)})`)
@Check("ck_recorrencias_frequencia", `"frequencia" IN (${emSql(FREQUENCIAS_RECORRENCIA)})`)
@Check("ck_recorrencias_valor", `"valor" > 0`)
@Check("ck_recorrencias_dia", `"dia" BETWEEN 1 AND 31`)
// Anual tem mês; mensal e semanal, não. Semanal usa o dia da semana (1 a 7).
@Check(
  "ck_recorrencias_mes",
  `("frequencia" = 'anual' AND "mes" BETWEEN 1 AND 12) OR ("frequencia" = 'mensal' AND "mes" IS NULL) OR ("frequencia" = 'semanal' AND "mes" IS NULL AND "dia" <= 7)`,
)
@Check("ck_recorrencias_intervalo", `"intervalo" BETWEEN 1 AND 12`)
@Check("ck_recorrencias_periodo", `"fim" IS NULL OR "fim" >= "inicio"`)
export class Recorrencia {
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
  natureza: NaturezaResultado;

  @Column({ type: "varchar", length: 150 })
  descricao: string;

  @ManyToOne(() => Categoria, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "categoria_id" })
  categoria?: Relation<Categoria>;

  @Column({ type: "uuid" })
  categoriaId: string;

  @ManyToOne(() => Pessoa, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "pessoa_id" })
  pessoa?: Relation<Pessoa>;

  @Column({ type: "uuid", nullable: true })
  pessoaId: string | null;

  @Column({ type: "varchar", length: 10 })
  classificacao: ClassificacaoLancamento;

  @Column({ type: "varchar", length: 1000, nullable: true })
  observacao: string | null;

  /** Valor estimado de cada ocorrência, em centavos. */
  @Column({ type: "bigint" })
  valor: number;

  @Column({ type: "varchar", length: 10 })
  frequencia: FrequenciaRecorrencia;

  @Column({ type: "smallint" })
  dia: number;

  @Column({ type: "smallint", nullable: true })
  mes: number | null;

  /** A cada quantas semanas (semanal) ou meses (mensal). */
  @Column({ type: "smallint", default: 1 })
  intervalo: number;

  @Column({ type: "date" })
  inicio: string;

  @Column({ type: "date", nullable: true })
  fim: string | null;

  /** Desativada, para de gerar; as já geradas continuam. */
  @Column({ type: "boolean", default: true })
  ativa: boolean;

  /**
   * Até onde já gerou lançamentos. Excluir uma ocorrência não a faz voltar: a geração
   * continua depois desta data, mesmo que a última ocorrência tenha sido apagada.
   */
  @Column({ type: "date", nullable: true })
  geradaAte: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadaEm: Date;
}
