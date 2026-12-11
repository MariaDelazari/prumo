/** Um aviso do sino: o que pede atenção agora. */
export interface Aviso {
  /** Estável entre consultas (ex.: "vencidas"), para a tela saber o que já foi visto. */
  id: string;
  /** alerta: algo errado; atencao: precisa agir logo; info: boa notícia ou novidade. */
  gravidade: "alerta" | "atencao" | "info";
  titulo: string;
  detalhe: string;
  /** Tela onde resolver. */
  link: string;
}
