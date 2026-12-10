import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from "typeorm";
import { Cartao } from "./cartao.entity.ts";

/**
 * Uma fatura por cartão e mês de vencimento, criada quando a primeira compra cai nela.
 * Os valores (compras, saldo anterior, pago) são calculados das parcelas e dos pagamentos.
 */
@Entity("faturas")
@Unique("uq_faturas_competencia", ["cartaoId", "competencia"])
@Check("ck_faturas_datas", `"fechamento" < "vencimento"`)
export class Fatura {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @ManyToOne(() => Cartao, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "cartao_id" })
  cartao?: Cartao;

  @Column({ type: "uuid" })
  cartaoId: string;

  /** Primeiro dia do mês do vencimento ("fatura de janeiro"). */
  @Column({ type: "date" })
  competencia: string;

  @Column({ type: "date" })
  fechamento: string;

  @Index()
  @Column({ type: "date" })
  vencimento: string;

  @CreateDateColumn({ type: "timestamptz" })
  criadaEm: Date;
}
