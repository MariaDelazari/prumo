import type { UsuarioResumo } from "./usuarios.ts";
import { z } from "./zod.ts";

export const filtroHistoricoSchema = z
  .object({
    entidade: z.string().max(40).optional(),
    entidadeId: z.uuid().optional(),
    pagina: z.coerce.number().int().min(1).max(1000).default(1),
  })
  .strict();

/** Uma alteração: quem fez, quando, o quê e onde ver. */
export interface ItemHistorico {
  id: string;
  quando: string;
  quem: UsuarioResumo;
  entidade: string;
  entidadeId: string;
  acao: string;
  /** Ex.: "Aluguel · R$ 1.800,00". */
  resumo: string;
  link: string | null;
}

/** Nomes do que foi alterado e das ações, como aparecem na tela. */
export const NOMES_ENTIDADE: Record<string, string> = {
  lancamento: "Lançamento",
  transferencia: "Transferência",
  ajuste: "Ajuste de saldo",
  fatura: "Fatura",
  recorrencia: "Conta recorrente",
  usuario: "Usuário",
  grupo_permissao: "Grupo de permissões",
  backup: "Backup",
};

export const NOMES_ACAO: Record<string, string> = {
  criar: "Criou",
  editar: "Editou",
  atualizar: "Alterou",
  excluir: "Excluiu",
  cancelar: "Cancelou",
  pagar: "Pagou",
  receber: "Recebeu",
  estornar: "Estornou",
  anexar: "Anexou arquivo",
  "remover anexo": "Removeu anexo",
  dar_como_perdido: "Deu como perdido",
  desfazer_perda: "Desfez a perda",
  restaurar: "Restaurou",
};
