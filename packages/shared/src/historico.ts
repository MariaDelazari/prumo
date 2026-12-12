import type { Avatar } from "./avatar.ts";
import type { UsuarioResumo } from "./usuarios.ts";
import { dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

export const filtroHistoricoSchema = z
  .object({
    entidade: z.string().max(40),
    entidadeId: z.uuid(),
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
  conta: "Conta",
  categoria: "Categoria",
  forma_pagamento: "Forma de pagamento",
  instituicao: "Instituição",
  pessoa: "Pessoa",
  meta: "Meta",
  orcamento: "Orçamento",
  sessao: "Acesso",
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
  guardar: "Guardou",
  retirar: "Retirou",
  excluir_movimento: "Apagou movimento",
  minha_parte: "Mudou a sua parte",
  compartilhar: "Compartilhou",
  entrar: "Entrou",
  sair: "Saiu",
  sair_todos: "Saiu de todos os aparelhos",
  encerrar_aparelho: "Encerrou um aparelho",
  falha_login: "Errou ao entrar",
  trocar_senha: "Trocou a senha",
  ativar_2fa: "Ativou a verificação em 2 etapas",
  desativar_2fa: "Desativou a verificação em 2 etapas",
  mudar_avatar: "Trocou a foto do perfil",
  mudar_capa: "Trocou a capa do perfil",
};

/** Filtros da tela de logs (Configurações › Logs). */
export const filtroLogsSchema = z
  .object({
    de: dataSchema.optional(),
    ate: dataSchema.optional(),
    usuarioId: z.uuid().optional(),
    entidade: z.string().max(40).optional(),
    acao: z.string().max(40).optional(),
    busca: z.string().trim().max(100).optional(),
    pagina: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export type FiltroLogs = z.infer<typeof filtroLogsSchema>;

/** Uma linha da tela de logs. */
export interface ItemLog {
  id: string;
  quando: string;
  /** Com o avatar: na lista aparece a foto, o ícone ou as iniciais de cada um. */
  quem: UsuarioResumo & { avatar: Avatar | null };
  entidade: string;
  entidadeId: string;
  acao: string;
  resumo: string;
  ip: string | null;
}

export interface PaginaLogs {
  itens: ItemLog[];
  total: number;
  porPagina: number;
  /** Para os filtros: quem aparece nos logs. */
  usuarios: UsuarioResumo[];
}

/** Um campo que mudou: antes e depois como foram gravados. */
export interface MudancaLog {
  campo: string;
  antes: unknown;
  depois: unknown;
}

/** O detalhe de um log: tudo o que foi gravado, campo a campo. */
export interface DetalheLog extends ItemLog {
  email: string;
  requestId: string | null;
  link: string | null;
  mudancas: MudancaLog[];
  /** Nome de cada id citado nas mudanças (conta, categoria, pessoa...). */
  nomes: Record<string, string>;
}

/** Como cada campo aparece no detalhe do log; o resto vira texto a partir do nome. */
export const CAMPOS_LOG: Record<string, { nome: string; tipo?: "reais" | "data" }> = {
  nome: { nome: "Nome" },
  descricao: { nome: "Descrição" },
  valor: { nome: "Valor", tipo: "reais" },
  valorTotal: { nome: "Valor total", tipo: "reais" },
  valorAlvo: { nome: "Meta", tipo: "reais" },
  valorPerdido: { nome: "Valor perdido", tipo: "reais" },
  valorPago: { nome: "Valor pago", tipo: "reais" },
  guardado: { nome: "Guardado", tipo: "reais" },
  limite: { nome: "Limite", tipo: "reais" },
  saldoInicial: { nome: "Saldo inicial", tipo: "reais" },
  saldoReal: { nome: "Saldo real", tipo: "reais" },
  saldoPrumo: { nome: "Saldo no Prumo", tipo: "reais" },
  diferenca: { nome: "Diferença", tipo: "reais" },
  data: { nome: "Data", tipo: "data" },
  vencimento: { nome: "Vencimento", tipo: "data" },
  prazo: { nome: "Prazo", tipo: "data" },
  dataSaldoInicial: { nome: "Data do saldo inicial", tipo: "data" },
  nascimento: { nome: "Nascimento", tipo: "data" },
  tipo: { nome: "Tipo" },
  natureza: { nome: "Natureza" },
  ativa: { nome: "Ativa" },
  ativo: { nome: "Ativo" },
  email: { nome: "E-mail" },
  grupo: { nome: "Grupo" },
  permissoes: { nome: "Permissões" },
  motivo: { nome: "Motivo" },
  motivoAnulacao: { nome: "Motivo do estorno" },
  observacao: { nome: "Observação" },
  categoriaId: { nome: "Categoria" },
  paiId: { nome: "Categoria principal" },
  contaId: { nome: "Conta" },
  contaOrigemId: { nome: "Conta de origem" },
  contaDestinoId: { nome: "Conta de destino" },
  pessoaId: { nome: "Pessoa" },
  instituicaoId: { nome: "Instituição" },
  formaPagamentoId: { nome: "Forma de pagamento" },
  cartaoId: { nome: "Cartão" },
  parcelas: { nome: "Parcelas" },
  parcela: { nome: "Parcela" },
  itens: { nome: "Itens" },
  mes: { nome: "Mês" },
  participantes: { nome: "Participantes" },
  aparelho: { nome: "Aparelho" },
  apelido: { nome: "Apelido" },
  telefone: { nome: "Telefone" },
  endereco: { nome: "Endereço" },
  documento: { nome: "Documento" },
  icone: { nome: "Ícone" },
  cor: { nome: "Cor" },
  classificacao: { nome: "Classificação" },
  numero: { nome: "Número" },
  situacao: { nome: "Situação" },
  baixas: { nome: "Pagamentos" },
  faturaId: { nome: "Fatura" },
  perda: { nome: "Perda" },
  desembolso: { nome: "Desembolso" },
  valorEmprestado: { nome: "Valor emprestado", tipo: "reais" },
  canceladoEm: { nome: "Cancelado em" },
  totalParcelas: { nome: "Total de parcelas" },
  geradas: { nome: "Geradas" },
  atualizadas: { nome: "Atualizadas" },
  canceladas: { nome: "Canceladas" },
  frequencia: { nome: "Frequência" },
};
