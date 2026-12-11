/** Fuso do Prumo: o "hoje" é sempre o do Brasil, qualquer que seja o fuso da máquina. */
const FUSO = "America/Sao_Paulo";

/**
 * Hoje (AAAA-MM-DD) no horário de Brasília. Sem fixar o fuso, um servidor em UTC
 * (o padrão do Docker) viraria o dia às 21h e erraria vencidos, avisos e recorrências.
 */
export const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: FUSO });
