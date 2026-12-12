import {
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
import { Lancamento } from "../lancamentos/lancamento.entity.ts";

/** Arquivo ligado a um lançamento (foto do recibo, PDF do boleto). O conteúdo fica no disco. */
@Entity("anexos")
export class Anexo {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @ManyToOne(() => Lancamento, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "lancamento_id" })
  lancamento?: Relation<Lancamento>;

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
