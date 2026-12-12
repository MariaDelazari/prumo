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
  type Relation,
} from "typeorm";
import { Usuario } from "../auth/usuario.entity.ts";
import type { CorCategoria, IconeCategoria, TipoMovimentoMeta } from "@prumo/shared";

/** Reserva virtual: o progresso vem dos movimentos; nenhum dinheiro sai das contas. */
@Entity("metas")
@Check("ck_metas_valor", `"valor_alvo" > 0`)
export class Meta {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @Column({ type: "varchar", length: 80 })
  nome: string;

  /** Em centavos. */
  @Column({ type: "bigint" })
  valorAlvo: number;

  @Column({ type: "date", nullable: true })
  prazo: string | null;

  /** Ícone e cor da caixinha (os mesmos das categorias). */
  @Column({ type: "varchar", length: 20, default: "dinheiro" })
  icone: IconeCategoria;

  @Column({ type: "varchar", length: 20, default: "verde" })
  cor: CorCategoria;

  /** Para que é o dinheiro: aparece na caixinha para lembrar do porquê. */
  @Column({ type: "varchar", length: 200, nullable: true })
  motivo: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @OneToMany(() => MovimentoMeta, (m) => m.meta)
  movimentos?: Relation<MovimentoMeta[]>;

  @OneToMany(() => MetaParticipante, (p) => p.meta)
  participantes?: Relation<MetaParticipante[]>;

  @OneToMany(() => MetaParte, (p) => p.meta)
  partes?: Relation<MetaParte[]>;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}

/** Quanto foi guardado (aporte) ou tirado (retirada) da meta, e quando. */
@Entity("meta_movimentos")
@Check("ck_meta_movimentos_tipo", `"tipo" IN ('aporte', 'retirada')`)
@Check("ck_meta_movimentos_valor", `"valor" > 0`)
export class MovimentoMeta {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Quem guardou ou retirou (numa caixinha compartilhada, pode ser outra pessoa). */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @ManyToOne(() => Meta, (m) => m.movimentos, { onDelete: "CASCADE" })
  @JoinColumn({ name: "meta_id" })
  meta?: Relation<Meta>;

  @Index()
  @Column({ type: "uuid" })
  metaId: string;

  @Column({ type: "varchar", length: 10 })
  tipo: TipoMovimentoMeta;

  /** Em centavos. */
  @Column({ type: "bigint" })
  valor: number;

  @Column({ type: "date" })
  data: string;

  @Column({ type: "varchar", length: 200, nullable: true })
  observacao: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;
}

/** Com quem a caixinha é compartilhada: a pessoa vê, guarda e retira, mas não edita a meta. */
@Entity("meta_participantes")
export class MetaParticipante {
  @PrimaryColumn({ type: "uuid" })
  metaId: string;

  @PrimaryColumn({ type: "uuid" })
  usuarioId: string;

  @ManyToOne(() => Meta, (m) => m.participantes, { onDelete: "CASCADE" })
  @JoinColumn({ name: "meta_id" })
  meta?: Relation<Meta>;

  @ManyToOne(() => Usuario, { onDelete: "CASCADE" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;
}

/**
 * A meta de cada pessoa numa caixinha compartilhada ("eu quero juntar tanto").
 * Quando há partes, o alvo da caixinha é a soma delas.
 */
@Entity("meta_partes")
@Check("ck_meta_partes_valor", `"valor_alvo" > 0`)
export class MetaParte {
  @PrimaryColumn({ type: "uuid" })
  metaId: string;

  @PrimaryColumn({ type: "uuid" })
  usuarioId: string;

  @ManyToOne(() => Meta, (m) => m.partes, { onDelete: "CASCADE" })
  @JoinColumn({ name: "meta_id" })
  meta?: Relation<Meta>;

  @ManyToOne(() => Usuario, { onDelete: "CASCADE" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Em centavos. */
  @Column({ type: "bigint" })
  valorAlvo: number;
}
