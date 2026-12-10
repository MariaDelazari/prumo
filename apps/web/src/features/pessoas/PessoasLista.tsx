import { PlusOutlined } from "@ant-design/icons";
import {
  NOMES_RELACIONAMENTO,
  type Pessoa,
  RELACIONAMENTOS,
  type Relacionamento,
} from "@prumo/shared";
import { Button, Empty, Input, Result, Skeleton } from "antd";
import { Building2, Search, User } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { BarraLista } from "../../components/BarraLista.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { formatarDocumento } from "../../lib/formatos.ts";
import { usePessoas } from "./api.ts";
import estilos from "./PessoasLista.module.css";

const LISTA = "/configuracoes/pessoas";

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

export function PessoasLista() {
  const { data: pessoas, isPending, isError, refetch } = usePessoas();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Relacionamento | null>(null);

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
    if (pessoas.length === 0) {
      return (
        <Empty
          className={estilos.vazio}
          description="Nenhuma pessoa ou empresa cadastrada ainda."
        />
      );
    }

    const encontradas = pessoas.filter(
      (p) => combina(p, busca) && (!filtro || p.relacionamentos.includes(filtro)),
    );
    return (
      <>
        <div className={estilos.filtros}>
          <Input
            allowClear
            size="large"
            prefix={<Search className={estilos.lupa} aria-hidden />}
            placeholder="Buscar por nome, CPF/CNPJ ou e-mail"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <div className={estilos.chips}>
            {[null, ...RELACIONAMENTOS].map((r) => (
              <button
                key={r ?? "todos"}
                type="button"
                aria-pressed={filtro === r}
                className={`${estilos.chip} ${filtro === r ? estilos.marcado : ""}`}
                onClick={() => setFiltro(r)}
              >
                {r ? NOMES_RELACIONAMENTO[r] : "Todos"}
              </button>
            ))}
          </div>
        </div>

        {encontradas.length === 0 ? (
          <Empty className={estilos.vazio} description="Ninguém encontrado com esse filtro." />
        ) : (
          <GrupoLista
            titulo={`${encontradas.length} ${encontradas.length === 1 ? "cadastro" : "cadastros"}`}
          >
            {encontradas.map((pessoa) => (
              <ItemLista
                key={pessoa.id}
                inativo={!pessoa.ativa}
                aoAbrir={() => navigate(`${LISTA}/${pessoa.id}`)}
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
        )}
      </>
    );
  }

  return (
    <>
      <BarraLista
        descricao="Pessoas e empresas com quem você tem dinheiro envolvido: fornecedores, clientes, quem te deve e a quem você deve. Um cadastro só para cada uma."
        acao={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => navigate(`${LISTA}/nova`)}
          >
            Nova pessoa ou empresa
          </Button>
        }
      />
      {conteudo()}
    </>
  );
}
