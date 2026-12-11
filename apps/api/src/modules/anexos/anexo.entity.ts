import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from "typeorm";
import { Lancamento } from "../lancamentos/lancamento.entity.ts";

/** Arquivo ligado a um lançamento (foto do recibo, PDF do boleto). O conteúdo fica no disco. */
@Entity("anexos")
export class Anexo {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Lancamento, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "lancamento_id" })
  lancamento?: Lancamento;

  @Index()
  @Column({ type: "uuid" })
  lancamentoId: string;

  /** Nome original, só para mostrar e baixar; nunca usado como caminho. */
  @Column({ type: "varchar", length: 200 })
  nome: string;

  @Column({ type: "varchar", length: 40 })
  mime: string;

  /** Em bytes. */
  @Column({ type: "int" })
  tamanho: number;

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;
}
