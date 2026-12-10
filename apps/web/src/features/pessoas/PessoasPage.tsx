import { PlusOutlined } from "@ant-design/icons";
import { NOMES_RELACIONAMENTO, type Pessoa, RELACIONAMENTOS } from "@prumo/shared";
import { Button, Empty, Input, Result, Skeleton } from "antd";
import { Building2, Search, User } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { formatarDocumento } from "../../lib/formatos.ts";
import { usePessoas } from "./api.ts";
import { GRUPOS_PESSOAS, type GrupoPessoas, grupoPessoas } from "./grupos.ts";
import estilos from "./PessoasPage.module.css";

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

function descricao(pessoa: Pessoa): string {
  const partes = [
    RELACIONAMENTOS.filter((r) => pessoa.relacionamentos.includes(r))
      .map((r) => NOMES_RELACIONAMENTO[r])
      .join(", "),
    pessoa.documento && formatarDocumento(pessoa.documento),
    pessoa.ativa ? null : "Inativa",
  ];
  return partes.filter(Boolean).join(" · ");
}

export function PessoasPage() {
  const { data: pessoas, isPending, isError, refetch } = usePessoas();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  // O filtro fica no endereço: ao voltar de um cadastro, ele continua o mesmo.
  const [parametros, setParametros] = useSearchParams();
  const grupo = grupoPessoas(parametros.get("filtro")) ?? GRUPOS_PESSOAS[0];
  const cadastro = (id: string) => `/pessoas/${id}?filtro=${grupo.chave}`;

  function conteudo() {
    if (isPending) return <Skeleton active />;
    if (isError) {
      return (
        <Result
          status="warning"
          title="Não foi possível carregar as pessoas"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }

    const encontradas = pessoas.filter((p) => doGrupo(p, grupo) && combina(p, busca));
    if (encontradas.length === 0) {
      return (
        <Empty
          className={estilos.vazio}
          description={busca ? "Ninguém encontrado com essa busca." : grupo.descricao}
        />
      );
    }
    return (
      <GrupoLista
        titulo={`${encontradas.length} ${encontradas.length === 1 ? "cadastro" : "cadastros"}`}
      >
        {encontradas.map((pessoa) => (
          <ItemLista
            key={pessoa.id}
            inativo={!pessoa.ativa}
            aoAbrir={() => navigate(cadastro(pessoa.id))}
            sigla={
              <Sigla
                nome={pessoa.nome}
                icone={pessoa.tipo === "juridica" ? <Building2 /> : <User />}
              />
            }
            titulo={pessoa.nome}
            subtitulo={descricao(pessoa)}
          />
        ))}
      </GrupoLista>
    );
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Pessoas"
        descricao="Pessoas e empresas com quem você tem dinheiro envolvido. Um cadastro só para cada uma."
        acoes={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => navigate(cadastro("nova"))}
          >
            Nova pessoa ou empresa
          </Button>
        }
      />

      {/* Filtros numa linha só, com a quantidade de cada um, e a busca ao lado. */}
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
        <Input
          allowClear
          className={estilos.busca}
          prefix={<Search className={estilos.lupa} aria-hidden />}
          placeholder="Buscar nome, CPF/CNPJ ou e-mail"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {conteudo()}
    </>
  );
}
