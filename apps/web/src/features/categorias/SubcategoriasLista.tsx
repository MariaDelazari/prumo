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

const LISTA = "/configuracoes/subcategorias";

export function SubcategoriasLista() {
  const { data: categorias, isError, refetch } = useCategorias();
  const salvar = useSalvarCategoria();
  const excluir = useExcluirCategoria();
  const avisos = useAvisosSituacao();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [parametros, setParametros] = useSearchParams();
  const tipo: TipoCategoria = parametros.get("tipo") === "receita" ? "receita" : "despesa";

  const maeDe = (sub: Categoria) => categorias?.find((c) => c.id === sub.paiId);
  const subcategorias = categorias?.filter((c) => c.paiId);
  const contar = (t: TipoCategoria) => subcategorias?.filter((c) => c.tipo === t).length ?? 0;

  // Agrupadas pela categoria e, dentro dela, por nome; a busca vale para as duas.
  const filtradas = subcategorias
    ?.filter(
      (s) =>
        s.tipo === tipo &&
        normalizar(`${s.nome} ${maeDe(s)?.nome ?? ""}`).includes(normalizar(busca)),
    )
    .toSorted(
      (a, b) =>
        (maeDe(a)?.nome ?? "").localeCompare(maeDe(b)?.nome ?? "", "pt-BR") ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    );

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
      busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar subcategoria ou categoria" }}
      novo={{ rotulo: "Nova subcategoria", aoClicar: () => navigate(`${LISTA}/nova?tipo=${tipo}`) }}
      dados={filtradas}
      erro={
        isError
          ? { titulo: "Não foi possível carregar as subcategorias", aoTentarDeNovo: refetch }
          : null
      }
      vazio={
        tipo === "despesa"
          ? "Nenhuma subcategoria de despesa ainda."
          : "Nenhuma subcategoria de receita ainda."
      }
      aoAbrir={(sub) => navigate(`${LISTA}/${sub.id}`)}
      colunas={[
        {
          title: "Subcategoria",
          key: "nome",
          render: (_, sub) => <NomeTabela nome={sub.nome} />,
        },
        {
          title: "Categoria",
          key: "categoria",
          render: (_, sub) => {
            const mae = maeDe(sub);
            return (
              mae && (
                <span className={estilos.nome}>
                  <IconeCategoriaVisual icone={mae.icone} cor={mae.cor} tamanho={28} />
                  {mae.nome}
                </span>
              )
            );
          },
        },
        ...colunasSituacao<Categoria>({
          exclusao: {
            nome: (sub) => sub.nome,
            excluir: (sub) => excluir.mutateAsync(sub.id),
          },
          aoEditar: (sub) => navigate(`${LISTA}/${sub.id}`),
          aoAlternarAtiva: ({ id, ...dados }, ativa) =>
            salvar.mutate({ id, dados: { ...dados, ativa } }, avisos(ativa)),
        }),
      ]}
    />
  );
}
