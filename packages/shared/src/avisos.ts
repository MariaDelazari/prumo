/** Um aviso do sino: o que pede atenção agora. */
export interface Aviso {
  /** Estável entre consultas (ex.: "vencidas"), para a tela saber o que já foi visto. */
  id: string;
  gravidade: "alerta" | "atencao";
  titulo: string;
  detalhe: string;
  /** Tela onde resolver. */
  link: string;
}
