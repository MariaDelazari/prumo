import { PlusOutlined } from "@ant-design/icons";
import {
  App,
  Button,
  Empty,
  Input,
  Result,
  Switch,
  Table,
  type TableColumnsType,
  Tooltip,
} from "antd";
import { Pencil, Search, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { usePodeAqui } from "../features/auth/permissoes.ts";
import estilos from "./TabelaCadastro.module.css";

interface Filtro {
  chave: string;
  rotulo: string;
  quantidade: number;
}

interface Props<T> {
  /** Filtros em linha, com a quantidade de cada um. */
  filtros?: { opcoes: Filtro[]; atual: string; aoMudar: (chave: string) => void };
  /** Controle extra antes da busca, ex.: o mês da listagem de lançamentos. */
  extra?: ReactNode;
  busca: { valor: string; aoMudar: (valor: string) => void; placeholder: string };
  /** Botões antes do de cadastrar, ex.: "Transferência" em Lançamentos. */
  acoes?: ReactNode;
  /** Botão de cadastrar, ex.: "Nova conta". Sem ele, a lista é só de consulta (ex.: Logs). */
  novo?: { rotulo: string; aoClicar: () => void };
  colunas: TableColumnsType<T>;
  /** Já filtrados; undefined enquanto carrega. */
  dados: T[] | undefined;
  erro: { titulo: string; aoTentarDeNovo: () => void } | null;
  vazio: string;
  aoAbrir: (item: T) => void;
  /** Rodapé da tabela, ex.: o total. */
  rodape?: ReactNode;
  /** Como contar as linhas no rodapé: singular e plural. */
  contagem?: [string, string];
  /** Paginação feita pela API (listas grandes, como os logs); sem ela, pagina na tela. */
  paginas?: { atual: number; total: number; porPagina: number; aoMudar: (pagina: number) => void };
}

/** Listagem de cadastro: um painel com filtros, busca e botão de cadastro em cima da tabela. */
export function TabelaCadastro<T extends { id: string; ativa?: boolean }>(props: Props<T>) {
  const { filtros, extra, busca, acoes, novo, colunas, dados, erro, vazio, aoAbrir, rodape } =
    props;
  const [singular, plural] = props.contagem ?? ["cadastro", "cadastros"];
  // Cadastrar e ativar/inativar só aparecem para quem tem a ação liberada.
  const podeCriar = usePodeAqui("criar");
  const visiveis = usePodeAqui("editar") ? colunas : colunas.filter((c) => c.key !== "ativa");
  const trilho = useRef<HTMLElement>(null);
  // Quando os filtros não cabem (celular), as bordas esmaecem do lado em que há mais.
  const [mais, setMais] = useState({ antes: false, depois: false });
  const medir = () => {
    const t = trilho.current;
    if (!t) return;
    setMais({
      antes: t.scrollLeft > 1,
      depois: t.scrollLeft + t.clientWidth < t.scrollWidth - 1,
    });
  };
  const atualFiltro = filtros?.atual;
  useEffect(() => {
    // O filtro escolhido sempre fica à vista, mesmo se estava escondido para o lado.
    // (Rola só a faixa de filtros; scrollIntoView arrastaria o painel junto.)
    const t = trilho.current;
    const escolhido = t?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (t && escolhido) {
      t.scrollLeft = escolhido.offsetLeft - (t.clientWidth - escolhido.offsetWidth) / 2;
    }
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [atualFiltro]);

  return (
    <section className={estilos.painel}>
      <div className={estilos.barra}>
        {filtros && (
          <nav
            ref={trilho}
            onScroll={medir}
            className={`${estilos.filtros} ${mais.antes ? estilos.maisAntes : ""} ${mais.depois ? estilos.maisDepois : ""}`}
            aria-label="Filtros"
          >
            {filtros.opcoes.map((f) => (
              <button
                key={f.chave}
                type="button"
                aria-pressed={f.chave === filtros.atual}
                className={`${estilos.filtro} ${f.chave === filtros.atual ? estilos.ativo : ""}`}
                onClick={() => filtros.aoMudar(f.chave)}
              >
                {f.rotulo}
                <span className={estilos.quantidade}>{f.quantidade}</span>
              </button>
            ))}
          </nav>
        )}
        <div className={estilos.ferramentas}>
          {extra}
          <Input
            allowClear
            className={estilos.busca}
            prefix={<Search className={estilos.lupa} aria-hidden />}
            placeholder={busca.placeholder}
            value={busca.valor}
            onChange={(e) => busca.aoMudar(e.target.value)}
          />
          {acoes}
          {podeCriar && novo && (
            <Button type="primary" icon={<PlusOutlined />} onClick={novo.aoClicar}>
              {novo.rotulo}
            </Button>
          )}
        </div>
      </div>

      {erro ? (
        <Result
          status="warning"
          title={erro.titulo}
          extra={<Button onClick={erro.aoTentarDeNovo}>Tentar novamente</Button>}
        />
      ) : (
        <Table<T>
          className={estilos.tabela}
          rowKey="id"
          size="middle"
          // Rolagem lateral só com linhas; vazia, a tabela cabe na tela.
          scroll={dados?.length ? { x: "max-content" } : undefined}
          loading={!dados}
          columns={visiveis}
          dataSource={dados}
          rowClassName={(item) => (item.ativa === false ? (estilos.inativa ?? "") : "")}
          onRow={(item) => ({ onClick: () => aoAbrir(item) })}
          footer={rodape ? () => rodape : undefined}
          pagination={{
            ...(props.paginas && {
              current: props.paginas.atual,
              total: props.paginas.total,
              onChange: props.paginas.aoMudar,
            }),
            pageSize: props.paginas?.porPagina ?? 20,
            hideOnSinglePage: true,
            showSizeChanger: false,
            showTotal: (total) => `${total} ${total === 1 ? singular : plural}`,
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={busca.valor ? "Nada encontrado com essa busca." : vazio}
              />
            ),
          }}
        />
      )}
    </section>
  );
}

/** Nome em destaque com um detalhe menor embaixo. */
export function NomeTabela({ nome, detalhe }: { nome: string; detalhe?: ReactNode }) {
  return (
    <div className={estilos.nome}>
      <strong>{nome}</strong>
      {detalhe && <small>{detalhe}</small>}
    </div>
  );
}

/** Etiqueta suave para tipos e relacionamentos. */
export function EtiquetaTabela({ icone, children }: { icone?: ReactNode; children: ReactNode }) {
  return (
    <span className={estilos.etiqueta}>
      {icone}
      {children}
    </span>
  );
}

/** Botão só de ícone, com a dica ao passar o mouse (e o nome para leitores de tela). */
export function BotaoIcone(props: {
  dica: string;
  icone: ReactNode;
  onClick: () => void;
  perigo?: boolean;
}) {
  return (
    <Tooltip title={props.dica}>
      <Button
        type="text"
        aria-label={props.dica}
        icon={props.icone}
        danger={props.perigo}
        className={estilos.botaoIcone}
        onClick={props.onClick}
      />
    </Tooltip>
  );
}

interface Exclusao<T> {
  /** Nome que aparece na confirmação: "Excluir Nubank?". */
  nome: (item: T) => string;
  excluir: (item: T) => Promise<unknown>;
}

/** Editar e excluir (e os extras) de uma linha, só com ícones. */
function AcoesLinha<T>(props: {
  item: T;
  aoEditar: (item: T) => void;
  extras?: (item: T) => ReactNode;
  exclusao?: Exclusao<T>;
}) {
  const { item, aoEditar, extras, exclusao } = props;
  const editavel = usePodeAqui("editar");
  const podeExcluir = usePodeAqui("excluir");
  const { modal, message } = App.useApp();

  function confirmarExclusao() {
    if (!exclusao) return;
    modal.confirm({
      title: `Excluir ${exclusao.nome(item)}?`,
      // O banco recusa excluir o que está em uso; aí a saída é desativar.
      content:
        "Só dá para excluir o que não está em uso. Se já tiver lançamentos ou outros cadastros ligados, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        exclusao.excluir(item).then(
          () => message.success("Excluído."),
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    // O clique nos botões não abre o cadastro.
    <span className={estilos.acoes} onClick={(e) => e.stopPropagation()}>
      {editavel && extras?.(item)}
      <BotaoIcone
        dica={editavel ? "Editar" : "Ver"}
        icone={<Pencil aria-hidden />}
        onClick={() => aoEditar(item)}
      />
      {podeExcluir && exclusao && (
        <BotaoIcone
          dica="Excluir"
          icone={<Trash2 aria-hidden />}
          perigo
          onClick={confirmarExclusao}
        />
      )}
    </span>
  );
}

/** Colunas "Ativa" (chave) e "Ações" (ícones de editar e excluir), iguais em todas as listagens. */
export function colunasSituacao<T extends { ativa: boolean }>(acoes: {
  aoEditar: (item: T) => void;
  aoAlternarAtiva: (item: T, ativa: boolean) => void;
  /** Botões de ícone antes do Editar, ex.: "Ajustar saldo" nas contas (use BotaoIcone). */
  extras?: (item: T) => ReactNode;
  /** Sem ela, a linha não tem lixeira (ex.: usuários não são excluídos). */
  exclusao?: Exclusao<T>;
}): TableColumnsType<T> {
  return [
    {
      title: "Ativa",
      key: "ativa",
      align: "center",
      width: 80,
      responsive: ["md"],
      render: (_, item) => (
        // O clique na chave não abre o cadastro.
        <span onClick={(e) => e.stopPropagation()}>
          <Switch
            checked={item.ativa}
            aria-label={item.ativa ? "Inativar" : "Ativar"}
            onChange={(ativa) => acoes.aoAlternarAtiva(item, ativa)}
          />
        </span>
      ),
    },
    {
      title: "Ações",
      key: "acoes",
      align: "right",
      width: 140,
      responsive: ["sm"],
      render: (_, item) => (
        <AcoesLinha
          item={item}
          aoEditar={acoes.aoEditar}
          extras={acoes.extras}
          exclusao={acoes.exclusao}
        />
      ),
    },
  ];
}

/** Avisos de ativar/inativar na listagem, para passar ao mutate. */
export function useAvisosSituacao() {
  const { message } = App.useApp();
  return (ativa: boolean) => ({
    onSuccess: () => message.success(ativa ? "Cadastro ativado." : "Cadastro inativado."),
    onError: (erro: Error) => message.error(erro.message),
  });
}

/** Busca sem diferenciar maiúsculas nem acentos. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}
