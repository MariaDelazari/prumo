import type { Avatar, Capa, Endereco } from "@prumo/shared";
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
  type Relation,
} from "typeorm";
import { GrupoPermissao } from "../usuarios/grupo.entity.ts";

@Entity("usuarios")
export class Usuario {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()" })
  id: string;

  /** Sempre gravado em minúsculas (normalizado pelo schema de entrada). */
  @Column({ type: "varchar", length: 254, unique: true })
  email: string;

  @Column({ type: "varchar", length: 100 })
  nome: string;

  /** Como a pessoa gosta de ser chamada (saudação e menu). */
  @Column({ type: "varchar", length: 40, nullable: true })
  apelido: string | null;

  /** Só números, com DDD. */
  @Column({ type: "varchar", length: 11, nullable: true })
  telefone: string | null;

  @Column({ type: "date", nullable: true })
  nascimento: string | null;

  /** CEP, rua, número, complemento, bairro, cidade e UF (tudo opcional). */
  @Column({ type: "jsonb", nullable: true })
  endereco: Endereco | null;

  /** Foto, ícone ou iniciais (sem nada: iniciais na cor padrão). */
  @Column({ type: "jsonb", nullable: true })
  avatar: Avatar | null;

  /** A foto em si (até 400 KB). Fora das consultas comuns: só a rota da foto lê. */
  @Column({ type: "bytea", nullable: true, select: false })
  foto: Buffer | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  fotoMime: string | null;

  /** A capa atrás da foto: um fundo pronto ou uma imagem. */
  @Column({ type: "jsonb", nullable: true })
  capa: Capa | null;

  /** A imagem da capa (até 1 MB). Como a foto, só a rota da capa lê. */
  @Column({ type: "bytea", nullable: true, select: false })
  capaImagem: Buffer | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  capaMime: string | null;

  @Column({ type: "text" })
  senhaHash: string;

  @ManyToOne(() => GrupoPermissao, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "grupo_id" })
  grupo?: Relation<GrupoPermissao>;

  @Column({ type: "uuid" })
  grupoId: string;

  @Column({ type: "boolean", default: true })
  ativo: boolean;

  /** Falhas de login consecutivas; zera no login bem-sucedido. */
  @Column({ type: "integer", default: 0 })
  tentativasFalhas: number;

  @Column({ type: "timestamptz", nullable: true })
  bloqueadoAte: Date | null;

  @Column({ type: "timestamptz", default: () => "now()" })
  senhaAlteradaEm: Date;

  /** Segredo do 2FA, cifrado com TOTP_CHAVE. Fica gravado já ao iniciar a ativação. */
  @Column({ type: "text", nullable: true })
  totpSegredo: string | null;

  /** 2FA ligado: o login pede o código do aplicativo. */
  @Column({ type: "boolean", default: false })
  totpAtivo: boolean;

  /** Último passo de 30 s usado: o mesmo código não vale duas vezes. */
  @Column({ type: "bigint", nullable: true })
  totpUltimoPasso: number | null;

  /** Hashes (SHA-256) dos códigos de recuperação ainda não usados. */
  @Column({ type: "jsonb", default: () => "'[]'" })
  codigosRecuperacao: string[];

  /** Recuperação de senha por e-mail: hash (SHA-256) do link enviado e até quando vale. */
  @Column({ type: "varchar", length: 64, nullable: true })
  recuperacaoHash: string | null;

  @Column({ type: "timestamptz", nullable: true })
  recuperacaoExpiraEm: Date | null;

  @CreateDateColumn({ type: "timestamptz" })
  criadoEm: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  atualizadoEm: Date;
}
