import { NOMES_RELACIONAMENTO, type Pessoa } from "@prumo/shared";
import { Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import {
  colunasSituacao,
  EtiquetaTabela,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { formatarDocumento, formatarTelefone } from "../../lib/formatos.ts";
import { useExcluirPessoa, usePessoas, useSalvarPessoa } from "./api.ts";
import estilos from "./PessoasPage.module.css";
import { OPCOES_RELACIONAMENTO } from "./relacionamentos.tsx";

/** Pelo nome ou e-mail, e pelo CPF/CNPJ digitado com ou sem pontuação. */
function combina(pessoa: Pessoa, busca: string): boolean {
  const texto = normalizar(busca);
  const digitos = texto.replace(/\D/g, "");
  return (
    normalizar(pessoa.nome).includes(texto) ||
    (pessoa.email ?? "").includes(texto) ||
    (digitos.length >= 3 && (pessoa.documento ?? "").includes(digitos))
  );
}

export function PessoasPage() {
  const { data: pessoas, isError, refetch } = usePessoas();
  const salvar = useSalvarPessoa();
  const excluir = useExcluirPessoa();
  const avisos = useAvisosSituacao();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const abrir = (id: string) => navigate(`/pessoas/${id}`);

  return (
    <>
      <CabecalhoPagina
        icone={<Users />}
        titulo="Pessoas"
        descricao="Pessoas e empresas com quem você tem dinheiro envolvido."
      />
      <TabelaCadastro
        busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar nome, CPF/CNPJ ou e-mail" }}
        novo={{ rotulo: "Nova pessoa", aoClicar: () => abrir("nova") }}
        dados={pessoas?.filter((p) => combina(p, busca))}
        erro={
          isError
            ? { titulo: "Não foi possível carregar as pessoas", aoTentarDeNovo: refetch }
            : null
        }
        vazio="Nenhuma pessoa cadastrada ainda."
        aoAbrir={(pessoa) => abrir(pessoa.id)}
        colunas={[
          {
            title: "Nome",
            key: "nome",
            render: (_, pessoa) => (
              <NomeTabela
                nome={pessoa.nome}
                detalhe={
                  pessoa.documento &&
                  `${pessoa.tipo === "juridica" ? "CNPJ" : "CPF"}: ${formatarDocumento(pessoa.documento)}`
                }
              />
            ),
          },
          {
            title: "Relacionamento",
            key: "relacionamentos",
            responsive: ["sm"],
            render: (_, pessoa) =>
              pessoa.relacionamentos.length === 0 ? (
                <span className={estilos.semRelacionamento}>—</span>
              ) : (
                <div className={estilos.etiquetas}>
                  {OPCOES_RELACIONAMENTO.filter((o) =>
                    pessoa.relacionamentos.includes(o.valor),
                  ).map(({ valor, icone: Icone }) => (
                    <EtiquetaTabela key={valor} icone={<Icone aria-hidden />}>
                      {NOMES_RELACIONAMENTO[valor]}
                    </EtiquetaTabela>
                  ))}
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
          ...colunasSituacao<Pessoa>({
            exclusao: {
              nome: (pessoa) => pessoa.nome,
              excluir: (pessoa) => excluir.mutateAsync(pessoa.id),
            },
            aoEditar: (pessoa) => abrir(pessoa.id),
            aoAlternarAtiva: ({ id, ...dados }, ativa) =>
              salvar.mutate({ id, dados: { ...dados, ativa } }, avisos(ativa)),
          }),
        ]}
      />
    </>
  );
}
