import type { Aparelho } from "@prumo/shared";
import { MoreThan } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import { SESSAO_INATIVIDADE_MS } from "./auth.service.ts";
import { Sessao } from "./sessao.entity.ts";

/** "Chrome no Windows", a partir do User-Agent (só para reconhecer o aparelho). */
export function descreverAparelho(userAgent: string | null): string {
  if (!userAgent) return "Aparelho desconhecido";
  const sistema =
    [
      [/iPhone/, "iPhone"],
      [/iPad/, "iPad"],
      [/Android/, "Android"],
      [/Windows/, "Windows"],
      [/Mac OS X|Macintosh/, "Mac"],
      [/CrOS/, "Chromebook"],
      [/Linux/, "Linux"],
    ].find(([padrao]) => (padrao as RegExp).test(userAgent))?.[1] ?? "sistema desconhecido";
  const navegador =
    [
      [/Edg\//, "Edge"],
      [/OPR\/|Opera/, "Opera"],
      [/Firefox\//, "Firefox"],
      [/SamsungBrowser/, "Samsung Internet"],
      [/Chrome\//, "Chrome"],
      [/Safari\//, "Safari"],
    ].find(([padrao]) => (padrao as RegExp).test(userAgent))?.[1] ?? "Navegador";
  return `${navegador as string} no ${sistema as string}`;
}

/** Onde a conta está aberta agora (sessões ainda válidas), a mais recente primeiro. */
export async function listar(usuarioId: string, sessaoAtual: string): Promise<Aparelho[]> {
  const agora = Date.now();
  const sessoes = await dataSource.getRepository(Sessao).find({
    where: {
      usuarioId,
      expiraEm: MoreThan(new Date(agora)),
      ultimoUsoEm: MoreThan(new Date(agora - SESSAO_INATIVIDADE_MS)),
    },
    order: { ultimoUsoEm: "DESC" },
  });
  return sessoes.map((s) => ({
    id: s.id,
    aparelho: descreverAparelho(s.userAgent),
    ip: s.ip,
    entrouEm: s.criadaEm.toISOString(),
    ultimoUsoEm: s.ultimoUsoEm.toISOString(),
    atual: s.id === sessaoAtual,
  }));
}

/** Tira um aparelho da conta. O atual sai pelo botão Sair. */
export async function encerrar(usuarioId: string, sessaoAtual: string, id: string): Promise<void> {
  if (id === sessaoAtual) throw new AppError("Para sair deste aparelho, use o botão Sair.", 422);
  const { affected } = await dataSource.getRepository(Sessao).delete({ id, usuarioId });
  if (!affected) throw new AppError("Aparelho não encontrado.", 404);
}
