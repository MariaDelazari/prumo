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
} from "typeorm";
import type { TipoMovimentoMeta } from "@prumo/shared";

/** Reserva virtual: o progresso vem dos movimentos; nenhum dinheiro sai das contas. */
@Entity("metas")
@Check("ck_metas_valor", `"valor_alvo" > 0`)
export class Meta {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 80 })
  nome: string;

  /** Em centavos. */
  @Column({ type: "bigint" })
  valorAlvo: number;

  @Column({ type: "date", nullable: true })
  prazo: string | null;

  @Column({ type: "boolean", default: true })
  ativa: boolean;

  @OneToMany(() => MovimentoMeta, (m) => m.meta)
  movimentos?: MovimentoMeta[];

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

  @ManyToOne(() => Meta, (m) => m.movimentos, { onDelete: "CASCADE" })
  @JoinColumn({ name: "meta_id" })
  meta?: Meta;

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
