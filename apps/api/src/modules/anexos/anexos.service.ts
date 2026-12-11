import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Anexo as AnexoResposta, TipoAnexo } from "@prumo/shared";
import { env } from "../../config/env.ts";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";
import { Anexo } from "./anexo.entity.ts";

const pasta = () => path.resolve(env.ANEXOS_DIR);
/** No disco, o arquivo se chama só pelo id: nada do nome enviado entra no caminho. */
const caminho = (id: string) => path.join(pasta(), id);

/** O tipo pelo conteúdo (assinatura dos primeiros bytes); fora da lista, recusa. */
function tipoPeloConteudo(dados: Buffer): TipoAnexo | null {
  const inicio = dados.subarray(0, 12);
  if (inicio.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (inicio[0] === 0xff && inicio[1] === 0xd8 && inicio[2] === 0xff) return "image/jpeg";
  if (inicio.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (
    inicio.subarray(0, 4).toString("latin1") === "RIFF" &&
    inicio.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function paraResposta(a: Anexo): AnexoResposta {
  return {
    id: a.id,
    lancamentoId: a.lancamentoId,
    nome: a.nome,
    mime: a.mime as TipoAnexo,
    tamanho: a.tamanho,
    criadoEm: a.criadoEm.toISOString(),
  };
}

/** Nome para mostrar: sem barras nem caracteres de controle, e curto. */
function nomeSeguro(nome: string): string {
  const limpo = nome.replace(/[\\/\p{Cc}]/gu, "").trim();
  return (limpo || "anexo").slice(0, 200);
}

export async function doLancamento(lancamentoId: string): Promise<AnexoResposta[]> {
  const anexos = await dataSource.manager.find(Anexo, {
    where: { lancamentoId, usuarioId: dono() },
    order: { criadoEm: "ASC" },
  });
  return anexos.map(paraResposta);
}

export async function enviar(
  contexto: Contexto,
  lancamentoId: string,
  nome: string,
  dados: Buffer,
): Promise<AnexoResposta> {
  await lancamentos.detalhar(lancamentoId); // 404 se não existir
  const mime = tipoPeloConteudo(dados);
  if (!mime) throw new AppError("Envie uma foto (JPG, PNG, WebP) ou um PDF.", 422);

  return dataSource.transaction(async (manager) => {
    const anexo = await manager.save(
      manager.create(Anexo, { lancamentoId, nome: nomeSeguro(nome), mime, tamanho: dados.length }),
    );
    // Grava o arquivo dentro da transação: se falhar, o registro também não fica.
    await mkdir(pasta(), { recursive: true });
    await writeFile(caminho(anexo.id), dados, { flag: "wx" });
    const resposta = paraResposta(anexo);
    await auditoria.registrar(manager, contexto, {
      entidade: "lancamento",
      entidadeId: lancamentoId,
      acao: "anexar",
      depois: resposta,
    });
    return resposta;
  });
}

export async function abrir(id: string): Promise<{ anexo: AnexoResposta; dados: Buffer }> {
  const anexo = await dataSource.manager.findOneBy(Anexo, { id, usuarioId: dono() });
  if (!anexo) throw new AppError("Anexo não encontrado.", 404);
  try {
    return { anexo: paraResposta(anexo), dados: await readFile(caminho(id)) };
  } catch {
    throw new AppError("O arquivo deste anexo não foi encontrado no servidor.", 404);
  }
}

export async function excluir(contexto: Contexto, id: string): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const anexo = await manager.findOneBy(Anexo, { id, usuarioId: dono() });
    if (!anexo) throw new AppError("Anexo não encontrado.", 404);
    await manager.remove(anexo);
    await auditoria.registrar(manager, contexto, {
      entidade: "lancamento",
      entidadeId: anexo.lancamentoId,
      acao: "remover anexo",
      antes: paraResposta({ ...anexo, id }),
    });
  });
  await rm(caminho(id), { force: true });
}
