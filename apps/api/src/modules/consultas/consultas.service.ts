import { type EmpresaDoCnpj, type EnderecoDoCep, UFS } from "@prumo/shared";
import { logger } from "../../shared/logger.ts";
import { AppError } from "../../shared/errors.ts";

/** Serviços públicos, sem chave. Só os dígitos (já validados) vão na URL. */
const VIACEP = "https://viacep.com.br/ws";
const MINHA_RECEITA = "https://minhareceita.org";
const ESPERA_MS = 8000;

const FORA_DO_AR = "Não foi possível consultar agora. Tente de novo ou preencha à mão.";

const texto = (valor: unknown) => (typeof valor === "string" && valor.trim() ? valor.trim() : null);
const uf = (valor: unknown) =>
  (UFS as readonly string[]).includes(String(valor)) ? (valor as EnderecoDoCep["uf"]) : null;

/** GET com tempo limite. Falha de rede ou demora vira uma mensagem amigável (503). */
async function buscar(url: string): Promise<Response> {
  try {
    return await fetch(url, {
      signal: AbortSignal.timeout(ESPERA_MS),
      headers: { Accept: "application/json" },
    });
  } catch (err) {
    logger.warn({ err, servico: new URL(url).host }, "Consulta externa sem resposta");
    throw new AppError(FORA_DO_AR, 503);
  }
}

/** O corpo em JSON; se o serviço mandar outra coisa (ex.: página de erro), conta como fora do ar. */
async function lerJson(resposta: Response): Promise<Record<string, unknown>> {
  try {
    return (await resposta.json()) as Record<string, unknown>;
  } catch {
    throw new AppError(FORA_DO_AR, 503);
  }
}

export async function cep(digitos: string): Promise<EnderecoDoCep> {
  const resposta = await buscar(`${VIACEP}/${digitos}/json/`);
  if (resposta.status === 400) throw new AppError("CEP inválido.", 422);
  if (!resposta.ok) throw new AppError(FORA_DO_AR, 503);
  const dados = await lerJson(resposta);
  // O ViaCEP responde 200 com { erro: true } quando o CEP não existe.
  if (dados.erro) throw new AppError("CEP não encontrado.", 404);
  return {
    cep: digitos,
    logradouro: texto(dados.logradouro),
    bairro: texto(dados.bairro),
    cidade: texto(dados.localidade),
    uf: uf(dados.uf),
  };
}

/** "AVENIDA" + "REPUBLICA DO CHILE" → "Avenida Republica do Chile" fica como veio, só junta. */
const juntar = (...partes: unknown[]) => partes.map(texto).filter(Boolean).join(" ") || null;

export async function cnpj(digitos: string): Promise<EmpresaDoCnpj> {
  const resposta = await buscar(`${MINHA_RECEITA}/${digitos}`);
  if (resposta.status === 404) throw new AppError("CNPJ não encontrado na Receita.", 404);
  if (resposta.status === 400) throw new AppError("CNPJ inválido.", 422);
  if (!resposta.ok) throw new AppError(FORA_DO_AR, 503);
  const d = await lerJson(resposta);
  const cepEmpresa = texto(d.cep)?.replace(/\D/g, "") ?? null;
  const endereco = {
    cep: cepEmpresa && cepEmpresa.length === 8 ? cepEmpresa : null,
    logradouro: juntar(d.descricao_tipo_de_logradouro, d.logradouro),
    numero: texto(d.numero),
    complemento: texto(d.complemento),
    bairro: texto(d.bairro),
    cidade: texto(d.municipio),
    uf: uf(d.uf),
  };
  const telefone = texto(d.ddd_telefone_1)?.replace(/\D/g, "") ?? null;
  return {
    cnpj: digitos,
    razaoSocial: texto(d.razao_social) ?? "",
    nomeFantasia: texto(d.nome_fantasia),
    situacao: texto(d.descricao_situacao_cadastral),
    telefone: telefone && /^\d{10,11}$/.test(telefone) ? telefone : null,
    email: texto(d.email)?.toLowerCase() ?? null,
    endereco: Object.values(endereco).some((v) => v !== null) ? endereco : null,
  };
}
