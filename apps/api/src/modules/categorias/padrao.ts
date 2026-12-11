import type { CorCategoria, IconeCategoria } from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { Categoria } from "./categoria.entity.ts";

/** Categorias com que todo usuário novo começa (as mesmas que o Prumo trazia de início). */
const PADRAO: {
  nome: string;
  tipo: "despesa" | "receita";
  icone: IconeCategoria;
  cor: CorCategoria;
  filhas?: string[];
}[] = [
  {
    nome: "Alimentação",
    tipo: "despesa",
    icone: "refeicao",
    cor: "laranja",
    filhas: ["Mercado", "Restaurante", "Delivery"],
  },
  {
    nome: "Moradia",
    tipo: "despesa",
    icone: "casa",
    cor: "azul",
    filhas: ["Aluguel", "Energia", "Água"],
  },
  {
    nome: "Transporte",
    tipo: "despesa",
    icone: "carro",
    cor: "indigo",
    filhas: ["Combustível", "Manutenção"],
  },
  { nome: "Saúde", tipo: "despesa", icone: "saude", cor: "vermelho" },
  { nome: "Educação", tipo: "despesa", icone: "educacao", cor: "amarelo" },
  { nome: "Lazer", tipo: "despesa", icone: "lazer", cor: "rosa" },
  { nome: "Assinaturas", tipo: "despesa", icone: "assinatura", cor: "roxo" },
  { nome: "Compras pessoais", tipo: "despesa", icone: "compras", cor: "ciano" },
  { nome: "Salário", tipo: "receita", icone: "salario", cor: "verde" },
  { nome: "Freelance", tipo: "receita", icone: "freelance", cor: "azul" },
  { nome: "Vendas", tipo: "receita", icone: "vendas", cor: "laranja" },
  { nome: "Rendimentos", tipo: "receita", icone: "rendimentos", cor: "roxo" },
  { nome: "Outros recebimentos", tipo: "receita", icone: "dinheiro", cor: "cinza" },
];

export async function criarCategoriasPadrao(manager: EntityManager, usuarioId: string) {
  for (const { filhas = [], ...mae } of PADRAO) {
    const criada = await manager.save(
      manager.create(Categoria, { ...mae, usuarioId, ativa: true }),
    );
    for (const nome of filhas) {
      await manager.save(
        manager.create(Categoria, {
          nome,
          tipo: mae.tipo,
          paiId: criada.id,
          icone: null,
          cor: null,
          usuarioId,
          ativa: true,
        }),
      );
    }
  }
}
