import type { Permissoes } from "@prumo/shared";
import { Column, CreateDateColumn, Entity, Index, PrimaryColumn, UpdateDateColumn } from "typeorm";

/** O que cada usuário do grupo pode ver e alterar, área por área. */
@Entity("grupos_permissao")
@Index("uq_grupos_permissao_nome", { synchronize: false })
// Um só grupo Administrador (o que tem tudo e não pode ser mudado).
@Index("uq_grupos_permissao_administrador", ["administrador"], {
  unique: true,
  where: `"administrador"`,
})
export class GrupoPermissao {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  @Column({ type: "varchar", length: 60 })
  nome: string;

  @Column({ type: "boolean", default: false })
  administrador: boolean;

  /** Ações liberadas, como "contas.criar". Ausente: sem acesso. No Administrador, ignorado. */
  @Column({ type: "jsonb", default: () => "'[]'" })
  permissoes: Permissoes;

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadoEm: Date;
}
