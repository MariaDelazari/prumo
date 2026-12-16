import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Anexo as AnexoResposta, TipoAnexo } from "@prumo/shared";
import { env } from "../../config/env.ts";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { tipoPeloConteudo } from "../../shared/arquivos.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";
import { Anexo } from "./anexo.entity.ts";

const pasta = () => path.resolve(env.ANEXOS_DIR);
/** No disco, o arquivo se chama só pelo id: nada do nome enviado entra no caminho. */
const caminho = (id: string) => path.join(pasta(), id);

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
  const mime = tipoPeloConteudo(dados) as TipoAnexo | null;
  if (!mime) throw new AppError("Envie uma foto (JPG, PNG, WebP) ou um PDF.", 422);

  let gravado: string | null = null;
  try {
    return await dataSource.transaction(async (manager) => {
      const anexo = await manager.save(
        manager.create(Anexo, {
          lancamentoId,
          nome: nomeSeguro(nome),
          mime,
          tamanho: dados.length,
        }),
      );
      // Grava o arquivo dentro da transação: se falhar, o registro também não fica.
      await mkdir(pasta(), { recursive: true });
      await writeFile(caminho(anexo.id), dados, { flag: "wx" });
      gravado = anexo.id;
      const resposta = paraResposta(anexo);
      await auditoria.registrar(manager, contexto, {
        entidade: "lancamento",
        entidadeId: lancamentoId,
        acao: "anexar",
        depois: resposta,
      });
      return resposta;
    });
  } catch (erro) {
    // O registro foi desfeito: o arquivo já gravado também sai do disco.
    if (gravado) await rm(caminho(gravado), { force: true });
    throw erro;
  }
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

/** Tira do disco os arquivos de anexos já apagados do banco (ex.: lançamento excluído). */
export async function apagarArquivos(ids: string[]): Promise<void> {
  await Promise.all(ids.map((id) => rm(caminho(id), { force: true })));
}
