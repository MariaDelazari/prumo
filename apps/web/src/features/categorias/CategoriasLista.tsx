import { PlusOutlined } from "@ant-design/icons";
import { type Categoria, type TipoCategoria } from "@prumo/shared";
import { Button, Empty, Result, Segmented, Skeleton } from "antd";
import { ChevronRight, Plus } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { BarraLista } from "../../components/BarraLista.tsx";
import { useCategorias } from "./api.ts";
import estilos from "./CategoriasLista.module.css";
import { CORES, IconeCategoriaVisual } from "./visual.tsx";

const LISTA = "/configuracoes/categorias";

const porNome = (a: Categoria, b: Categoria) => a.nome.localeCompare(b.nome, "pt-BR");

export function CategoriasLista() {
  const { data: categorias, isPending, isError, refetch } = useCategorias();
  const navigate = useNavigate();
  // A aba fica no endereço: ao voltar de um cadastro, ela continua a mesma.
  const [busca, setBusca] = useSearchParams();
  const tipo: TipoCategoria = busca.get("tipo") === "receita" ? "receita" : "despesa";

  const abrir = (id: string) => navigate(`${LISTA}/${id}`);
  const nova = (paiId?: string) =>
    navigate(`${LISTA}/nova?tipo=${tipo}${paiId ? `&pai=${paiId}` : ""}`);

  const contar = (t: TipoCategoria) =>
    categorias?.filter((c) => c.tipo === t && !c.paiId).length ?? 0;

  function conteudo() {
    if (isPending) return <Skeleton active />;
    if (isError) {
      return (
        <Result
          status="warning"
          title="Não foi possível carregar as categorias"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }

    const doTipo = categorias.filter((c) => c.tipo === tipo);
    const principais = doTipo.filter((c) => !c.paiId).toSorted(porNome);
    if (principais.length === 0) {
      return (
        <Empty
          className={estilos.vazio}
          description={
            tipo === "despesa"
              ? "Nenhuma categoria de despesa ainda."
              : "Nenhuma categoria de receita ainda."
          }
        />
      );
    }

    return (
      <div className={estilos.grade}>
        {principais.map((mae) => {
          const filhas = doTipo.filter((c) => c.paiId === mae.id).toSorted(porNome);
          return (
            <article
              key={mae.id}
              className={`${estilos.cartao} ${mae.ativa ? "" : estilos.inativa}`}
              style={{ "--cor": CORES[mae.cor ?? "cinza"].forte } as React.CSSProperties}
            >
              <button type="button" className={estilos.topo} onClick={() => abrir(mae.id)}>
                <IconeCategoriaVisual icone={mae.icone} cor={mae.cor} />
                <span className={estilos.textos}>
                  <strong>{mae.nome}</strong>
                  <small>
                    {filhas.length === 0
                      ? "Sem subcategorias"
                      : `${filhas.length} ${filhas.length === 1 ? "subcategoria" : "subcategorias"}`}
                    {mae.ativa ? "" : " · Inativa"}
                  </small>
                </span>
                <ChevronRight className={estilos.seta} aria-hidden />
              </button>
              <div className={estilos.filhas}>
                {filhas.map((filha) => (
                  <button
                    key={filha.id}
                    type="button"
                    className={`${estilos.etiqueta} ${filha.ativa ? "" : estilos.inativa}`}
                    onClick={() => abrir(filha.id)}
                  >
                    {filha.nome}
                  </button>
                ))}
                <button
                  type="button"
                  className={`${estilos.etiqueta} ${estilos.adicionar}`}
                  onClick={() => nova(mae.id)}
                >
                  <Plus aria-hidden /> Subcategoria
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <BarraLista
        descricao="Para onde vai e de onde vem o seu dinheiro. Use subcategorias para detalhar."
        acao={
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => nova()}>
            Nova categoria
          </Button>
        }
      />
      <Segmented
        block
        size="large"
        className={estilos.abas}
        value={tipo}
        onChange={(t) => setBusca({ tipo: t }, { replace: true })}
        options={[
          { value: "despesa", label: `Despesas (${contar("despesa")})` },
          { value: "receita", label: `Receitas (${contar("receita")})` },
        ]}
      />
      {conteudo()}
    </>
  );
}
