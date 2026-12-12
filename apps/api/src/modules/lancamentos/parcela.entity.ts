import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from "typeorm";
import { Usuario } from "../auth/usuario.entity.ts";
import { Fatura } from "../cartoes/fatura.entity.ts";
import { Lancamento } from "./lancamento.entity.ts";

/** Quanto vence e quando. `valor_pago` é a soma das baixas não anuladas. */
@Entity("parcelas")
@Unique("uq_parcelas_numero", ["lancamentoId", "numero"])
@Check("ck_parcelas_valor", `"valor" > 0`)
// O banco recusa pagamento a maior, mesmo se houver um erro no código.
@Check("ck_parcelas_valor_pago", `"valor_pago" >= 0 AND "valor_pago" <= "valor"`)
export class Parcela {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Usuario, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "usuario_id" })
  usuario?: Relation<Usuario>;

  /** Dono do registro: cada usuário só enxerga os próprios dados. */
  @Index()
  @Column({ type: "uuid" })
  usuarioId: string;

  @ManyToOne(() => Lancamento, (lancamento) => lancamento.parcelas, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "lancamento_id" })
  lancamento?: Relation<Lancamento>;

  @Column({ type: "uuid" })
  lancamentoId: string;

  @Column({ type: "smallint" })
  numero: number;

  /** Em centavos. */
  @Column({ type: "bigint" })
  valor: number;

  @Column({ type: "bigint", default: 0 })
  valorPago: number;

  @Index()
  @Column({ type: "date" })
  vencimento: string;

  @Column({ type: "timestamptz", nullable: true })
  canceladaEm: Date | null;

  @ManyToOne(() => Fatura, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "fatura_id" })
  fatura?: Relation<Fatura>;

  /** Só nas compras no cartão: a fatura que cobra esta parcela. */
  @Index()
  @Column({ type: "uuid", nullable: true })
  faturaId: string | null;
}
