/**
 * Hoje (AAAA-MM-DD) no fuso do servidor. Em produção, defina TZ=America/Sao_Paulo:
 * sem isso, um contêiner em UTC vira o dia às 21h e erra vencidos, avisos e recorrências.
 */
export const hoje = () => new Date().toLocaleDateString("sv-SE");
