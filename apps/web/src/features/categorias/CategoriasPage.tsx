import { DeleteOutlined, EditOutlined, MoreOutlined, PlusOutlined } from "@ant-design/icons";
import { type Categoria, type CategoriaInput, type TipoCategoria } from "@prumo/shared";
import { App, Button, Dropdown, Empty, Result, Segmented, Skeleton } from "antd";
import { useState } from "react";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { useCategorias, useExcluirCategoria } from "./api.ts";
import { CategoriaModal } from "./CategoriaModal.tsx";
import estilos from "./CategoriasPage.module.css";

/** undefined: modal fechado; sem id: nova; com id: edição. */
type Edicao = Categoria | CategoriaInput | undefined;

const porNome = (a: Categoria, b: Categoria) => a.nome.localeCompare(b.nome, "pt-BR");

export function CategoriasPage() {
  const { data: categorias, isPending, isError, refetch } = useCategorias();
  const excluir = useExcluirCategoria();
  const { message, modal } = App.useApp();
  const [tipo, setTipo] = useState<TipoCategoria>("despesa");
  const [edicao, setEdicao] = useState<Edicao>(undefined);

  const nova = (paiId: string | null = null): CategoriaInput => ({
    nome: "",
    tipo,
    paiId,
    ativa: true,
  });

  function confirmarExclusao(categoria: Categoria) {
    modal.confirm({
      title: `Excluir ${categoria.nome}?`,
      content: "Se ela já tiver subcategorias ou lançamentos, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(categoria.id).then(
          () => message.success("Categoria excluída."),
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  function acoes(categoria: Categoria) {
    const principal = !categoria.paiId;
    return (
      <Dropdown
        trigger={["click"]}
        menu={{
          items: [
            ...(principal
              ? [{ key: "sub", icon: <PlusOutlined />, label: "Nova subcategoria" }]
              : []),
            { key: "editar", icon: <EditOutlined />, label: "Editar" },
            { key: "excluir", icon: <DeleteOutlined />, label: "Excluir", danger: true },
          ],
          onClick: ({ key }) => {
            if (key === "sub") setEdicao(nova(categoria.id));
            else if (key === "editar") setEdicao(categoria);
            else confirmarExclusao(categoria);
          },
        }}
      >
        <Button type="text" icon={<MoreOutlined />} aria-label={`Ações de ${categoria.nome}`} />
      </Dropdown>
    );
  }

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
              ? "Cadastre para onde vai o seu dinheiro: mercado, aluguel..."
              : "Cadastre de onde vem o seu dinheiro: salário, vendas..."
          }
        />
      );
    }

    return (
      <GrupoLista
        titulo={`${principais.length} ${principais.length === 1 ? "categoria" : "categorias"}`}
      >
        {principais.map((mae) => {
          const filhas = doTipo.filter((c) => c.paiId === mae.id).toSorted(porNome);
          return (
            <div key={mae.id} className={estilos.bloco}>
              <ItemLista
                inativo={!mae.ativa}
                aoAbrir={() => setEdicao(mae)}
                sigla={<Sigla nome={mae.nome} />}
                titulo={mae.nome}
                subtitulo={[
                  filhas.length === 0
                    ? "Sem subcategorias"
                    : `${filhas.length} ${filhas.length === 1 ? "subcategoria" : "subcategorias"}`,
                  mae.ativa ? null : "Inativa",
                ]
                  .filter(Boolean)
                  .join(" · ")}
                acoes={acoes(mae)}
              />
              {filhas.length > 0 && (
                <div className={estilos.filhas}>
                  {filhas.map((filha) => (
                    <ItemLista
                      key={filha.id}
                      inativo={!filha.ativa}
                      aoAbrir={() => setEdicao(filha)}
                      sigla={<span className={estilos.ponto} />}
                      titulo={filha.nome}
                      subtitulo={filha.ativa ? undefined : "Inativa"}
                      acoes={acoes(filha)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </GrupoLista>
    );
  }

  const contar = (t: TipoCategoria) =>
    categorias?.filter((c) => c.tipo === t && !c.paiId).length ?? 0;

  return (
    <>
      <CabecalhoPagina
        titulo="Categorias"
        descricao="Para onde vai e de onde vem o seu dinheiro, com subcategorias para detalhar."
        acoes={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => setEdicao(nova())}
          >
            Nova categoria
          </Button>
        }
      />
      <Segmented
        block
        size="large"
        className={estilos.abas}
        value={tipo}
        onChange={setTipo}
        options={[
          { value: "despesa", label: `Despesas (${contar("despesa")})` },
          { value: "receita", label: `Receitas (${contar("receita")})` },
        ]}
      />
      {conteudo()}
      {edicao !== undefined && (
        <CategoriaModal categoria={edicao} onFechar={() => setEdicao(undefined)} />
      )}
    </>
  );
}
