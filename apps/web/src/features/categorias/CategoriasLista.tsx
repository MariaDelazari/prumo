import type { Categoria, TipoCategoria } from "@prumo/shared";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  colunasSituacao,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { useCategorias, useExcluirCategoria, useSalvarCategoria } from "./api.ts";
import estilos from "./CategoriasLista.module.css";
import { IconeCategoriaVisual } from "./visual.tsx";

const LISTA = "/configuracoes/categorias";

export function CategoriasLista() {
  const { data: categorias, isError, refetch } = useCategorias();
  const salvar = useSalvarCategoria();
  const excluir = useExcluirCategoria();
  const avisos = useAvisosSituacao();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  // O tipo fica no endereço: ao voltar de um cadastro, ele continua o mesmo.
  const [parametros, setParametros] = useSearchParams();
  const tipo: TipoCategoria = parametros.get("tipo") === "receita" ? "receita" : "despesa";

  const principais = categorias?.filter((c) => !c.paiId);
  const contar = (t: TipoCategoria) => principais?.filter((c) => c.tipo === t).length ?? 0;
  const subcategorias = (categoria: Categoria) =>
    categorias?.filter((c) => c.paiId === categoria.id).length ?? 0;

  return (
    <TabelaCadastro
      filtros={{
        atual: tipo,
        aoMudar: (chave) => setParametros({ tipo: chave }, { replace: true }),
        opcoes: [
          { chave: "despesa", rotulo: "Despesas", quantidade: contar("despesa") },
          { chave: "receita", rotulo: "Receitas", quantidade: contar("receita") },
        ],
      }}
      busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar categoria" }}
      novo={{ rotulo: "Nova categoria", aoClicar: () => navigate(`${LISTA}/nova?tipo=${tipo}`) }}
      dados={principais
        ?.filter((c) => c.tipo === tipo && normalizar(c.nome).includes(normalizar(busca)))
        .toSorted((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))}
      erro={
        isError
          ? { titulo: "Não foi possível carregar as categorias", aoTentarDeNovo: refetch }
          : null
      }
      vazio={
        tipo === "despesa"
          ? "Nenhuma categoria de despesa ainda."
          : "Nenhuma categoria de receita ainda."
      }
      aoAbrir={(categoria) => navigate(`${LISTA}/${categoria.id}`)}
      colunas={[
        {
          title: "Categoria",
          key: "nome",
          render: (_, categoria) => (
            <span className={estilos.nome}>
              <IconeCategoriaVisual icone={categoria.icone} cor={categoria.cor} tamanho={32} />
              <NomeTabela nome={categoria.nome} />
            </span>
          ),
        },
        {
          title: "Subcategorias",
          key: "subcategorias",
          responsive: ["sm"],
          render: (_, categoria) => subcategorias(categoria) || "Nenhuma",
        },
        ...colunasSituacao<Categoria>({
          exclusao: {
            nome: (categoria) => categoria.nome,
            excluir: (categoria) => excluir.mutateAsync(categoria.id),
          },
          aoEditar: (categoria) => navigate(`${LISTA}/${categoria.id}`),
          aoAlternarAtiva: ({ id, ...dados }, ativa) =>
            salvar.mutate({ id, dados: { ...dados, ativa } }, avisos(ativa)),
        }),
      ]}
    />
  );
}
