import { PlusOutlined } from "@ant-design/icons";
import { NOMES_RELACIONAMENTO, type Pessoa } from "@prumo/shared";
import {
  App,
  Button,
  Empty,
  Input,
  Result,
  Skeleton,
  Switch,
  Table,
  type TableColumnsType,
} from "antd";
import { Pencil, Search } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { formatarDocumento, formatarTelefone } from "../../lib/formatos.ts";
import { usePessoas, useSalvarPessoa } from "./api.ts";
import { GRUPOS_PESSOAS, type GrupoPessoas, grupoPessoas } from "./grupos.ts";
import estilos from "./PessoasPage.module.css";
import { OPCOES_RELACIONAMENTO } from "./relacionamentos.tsx";

/** Busca sem diferenciar maiúsculas nem acentos, também pelo documento só em números. */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function combina(pessoa: Pessoa, busca: string): boolean {
  const texto = normalizar(busca.trim());
  if (!texto) return true;
  const digitos = texto.replace(/\D/g, "");
  return (
    normalizar(pessoa.nome).includes(texto) ||
    (pessoa.email ?? "").includes(texto) ||
    (digitos.length >= 3 && (pessoa.documento ?? "").includes(digitos))
  );
}

function doGrupo(pessoa: Pessoa, grupo: GrupoPessoas): boolean {
  const relacionamentos: readonly string[] | null = grupo.relacionamentos;
  return !relacionamentos || pessoa.relacionamentos.some((r) => relacionamentos.includes(r));
}

interface Acoes {
  aoEditar: (pessoa: Pessoa) => void;
  aoAlternarAtiva: (pessoa: Pessoa, ativa: boolean) => void;
}

function colunas({ aoEditar, aoAlternarAtiva }: Acoes): TableColumnsType<Pessoa> {
  return [
    {
      title: "Nome",
      key: "nome",
      render: (_, pessoa) => (
        <div className={estilos.nome}>
          <strong>{pessoa.nome}</strong>
          {pessoa.documento && (
            <small>
              {pessoa.tipo === "juridica" ? "CNPJ" : "CPF"}: {formatarDocumento(pessoa.documento)}
            </small>
          )}
        </div>
      ),
    },
    {
      title: "Relacionamento",
      key: "relacionamentos",
      responsive: ["sm"],
      render: (_, pessoa) => (
        <div className={estilos.etiquetas}>
          {OPCOES_RELACIONAMENTO.filter((o) => pessoa.relacionamentos.includes(o.valor)).map(
            ({ valor, icone: Icone }) => (
              <span key={valor} className={estilos.etiqueta}>
                <Icone aria-hidden />
                {NOMES_RELACIONAMENTO[valor]}
              </span>
            ),
          )}
        </div>
      ),
    },
    {
      title: "Contato",
      key: "contato",
      responsive: ["lg"],
      render: (_, pessoa) => (
        <div className={estilos.contato}>
          {pessoa.telefone && <span>{formatarTelefone(pessoa.telefone)}</span>}
          {pessoa.email && <small>{pessoa.email}</small>}
        </div>
      ),
    },
    {
      title: "Ativa",
      key: "ativa",
      align: "center",
      width: 80,
      responsive: ["md"],
      render: (_, pessoa) => (
        // O clique na chave não abre o cadastro.
        <span onClick={(e) => e.stopPropagation()}>
          <Switch
            checked={pessoa.ativa}
            aria-label={pessoa.ativa ? "Inativar" : "Ativar"}
            onChange={(ativa) => aoAlternarAtiva(pessoa, ativa)}
          />
        </span>
      ),
    },
    {
      title: "Ações",
      key: "acoes",
      align: "center",
      width: 120,
      responsive: ["sm"],
      render: (_, pessoa) => (
        <Button
          icon={<Pencil className={estilos.lapis} aria-hidden />}
          onClick={(e) => {
            e.stopPropagation();
            aoEditar(pessoa);
          }}
        >
          Editar
        </Button>
      ),
    },
  ];
}

export function PessoasPage() {
  const { data: pessoas, isPending, isError, refetch } = usePessoas();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  // O filtro fica no endereço: ao voltar de um cadastro, ele continua o mesmo.
  const [parametros, setParametros] = useSearchParams();
  const grupo = grupoPessoas(parametros.get("filtro")) ?? GRUPOS_PESSOAS[0];
  const cadastro = (id: string) => `/pessoas/${id}?filtro=${grupo.chave}`;
  const salvar = useSalvarPessoa();
  const { message } = App.useApp();

  // Ativar/inativar direto na listagem, sem abrir o cadastro.
  function alternarAtiva(pessoa: Pessoa, ativa: boolean) {
    const { tipo, nome, documento, relacionamentos, telefone, email, observacao } = pessoa;
    salvar.mutate(
      {
        id: pessoa.id,
        dados: { tipo, nome, documento, relacionamentos, telefone, email, observacao, ativa },
      },
      {
        onSuccess: () => message.success(ativa ? "Cadastro ativado." : "Cadastro inativado."),
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  function conteudo() {
    if (isPending) return <Skeleton active className={estilos.carregando} />;
    if (isError) {
      return (
        <Result
          status="warning"
          title="Não foi possível carregar as pessoas"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }

    return (
      <Table
        className={estilos.tabela}
        rowKey="id"
        size="middle"
        scroll={{ x: "max-content" }}
        columns={colunas({
          aoEditar: (pessoa) => navigate(cadastro(pessoa.id)),
          aoAlternarAtiva: alternarAtiva,
        })}
        dataSource={pessoas.filter((p) => doGrupo(p, grupo) && combina(p, busca))}
        rowClassName={(pessoa) => (pessoa.ativa ? "" : (estilos.inativa ?? ""))}
        onRow={(pessoa) => ({ onClick: () => navigate(cadastro(pessoa.id)) })}
        pagination={{
          pageSize: 20,
          hideOnSinglePage: true,
          showSizeChanger: false,
          showTotal: (total) => `${total} ${total === 1 ? "cadastro" : "cadastros"}`,
        }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={busca ? "Ninguém encontrado com essa busca." : grupo.descricao}
            />
          ),
        }}
      />
    );
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Pessoas"
        descricao="Pessoas e empresas com quem você tem dinheiro envolvido. Um cadastro só para cada uma."
      />

      <section className={estilos.painel}>
        {/* Filtros numa linha só, com a quantidade de cada um; busca e cadastro ao lado. */}
        <div className={estilos.barra}>
          <nav className={estilos.filtros} aria-label="Filtrar pessoas">
            {GRUPOS_PESSOAS.map((g) => (
              <button
                key={g.chave}
                type="button"
                aria-pressed={g.chave === grupo.chave}
                className={`${estilos.filtro} ${g.chave === grupo.chave ? estilos.ativo : ""}`}
                onClick={() =>
                  setParametros(g.chave === "todas" ? {} : { filtro: g.chave }, { replace: true })
                }
              >
                {g.rotulo}
                <span className={estilos.quantidade}>
                  {pessoas?.filter((p) => doGrupo(p, g)).length ?? 0}
                </span>
              </button>
            ))}
          </nav>
          <div className={estilos.ferramentas}>
            <Input
              allowClear
              className={estilos.busca}
              prefix={<Search className={estilos.lupa} aria-hidden />}
              placeholder="Buscar nome, CPF/CNPJ ou e-mail"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate(cadastro("nova"))}
            >
              Nova pessoa
            </Button>
          </div>
        </div>
        {conteudo()}
      </section>
    </>
  );
}
