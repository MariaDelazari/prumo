import type { Endereco } from "./usuarios.ts";

/** O que a busca por CEP devolve para preencher o endereço. */
export interface EnderecoDoCep {
  cep: string;
  logradouro: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: Endereco["uf"];
}

/** O que a busca por CNPJ (Minha Receita) devolve para preencher a pessoa jurídica. */
export interface EmpresaDoCnpj {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  /** Ex.: "ATIVA", "BAIXADA". */
  situacao: string | null;
  telefone: string | null;
  email: string | null;
  endereco: Endereco | null;
}
