import { type Conta, NOMES_TIPO_CONTA, TIPOS_CONTA } from "@prumo/shared";
import { Button } from "antd";
import { Scale } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Sigla } from "../../components/Sigla.tsx";
import {
  colunasSituacao,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { formatarReais } from "../../lib/formatos.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useContas, useSalvarConta } from "./api.ts";
import estilos from "./ContasLista.module.css";
import { somar } from "./grupos.ts";

const LISTA = "/configuracoes/contas";

function Valor({ centavos }: { centavos: number }) {
  return (
    <span className={`${estilos.valor} ${centavos < 0 ? estilos.negativo : ""}`}>
      {formatarReais(centavos)}
    </span>
  );
}

export function ContasLista() {
  const { data: contas, isError, refetch } = useContas();
  const { data: instituicoes = [] } = useInstituicoes();
  const salvar = useSalvarConta();
  const avisos = useAvisosSituacao();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [parametros, setParametros] = useSearchParams();
  const tipo = parametros.get("tipo") ?? "todas";

  const instituicaoDe = (conta: Conta) => instituicoes.find((i) => i.id === conta.instituicaoId);
  const filtradas = contas?.filter(
    (c) =>
      (tipo === "todas" || c.tipo === tipo) &&
      normalizar(`${c.nome} ${instituicaoDe(c)?.nome ?? ""}`).includes(normalizar(busca)),
  );
  // Só aparecem os tipos que têm conta.
  const tipos = TIPOS_CONTA.filter((t) => contas?.some((c) => c.tipo === t));

  return (
    <TabelaCadastro
      filtros={{
        atual: tipo,
        aoMudar: (chave) =>
          setParametros(chave === "todas" ? {} : { tipo: chave }, { replace: true }),
        opcoes: [
          { chave: "todas", rotulo: "Todas", quantidade: contas?.length ?? 0 },
          ...tipos.map((t) => ({
            chave: t,
            rotulo: NOMES_TIPO_CONTA[t],
            quantidade: contas?.filter((c) => c.tipo === t).length ?? 0,
          })),
        ],
      }}
      busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar conta ou banco" }}
      novo={{ rotulo: "Nova conta", aoClicar: () => navigate(`${LISTA}/nova`) }}
      dados={filtradas}
      erro={
        isError ? { titulo: "Não foi possível carregar as contas", aoTentarDeNovo: refetch } : null
      }
      vazio="Nenhuma conta cadastrada ainda."
      aoAbrir={(conta) => navigate(`${LISTA}/${conta.id}`)}
      rodape={
        filtradas &&
        filtradas.length > 0 && (
          <span className={estilos.total}>
            Saldo das ativas <Valor centavos={somar(filtradas.filter((c) => c.ativa))} />
          </span>
        )
      }
      colunas={[
        {
          title: "Conta",
          key: "nome",
          render: (_, conta) => (
            <NomeTabela nome={conta.nome} detalhe={NOMES_TIPO_CONTA[conta.tipo]} />
          ),
        },
        {
          title: "Instituição",
          key: "instituicao",
          responsive: ["sm"],
          render: (_, conta) => {
            const instituicao = instituicaoDe(conta);
            return (
              instituicao && (
                <span className={estilos.instituicao}>
                  <Sigla nome={instituicao.nome} ispb={instituicao.ispb} />
                  {instituicao.nome}
                </span>
              )
            );
          },
        },
        {
          title: "Saldo atual",
          key: "saldo",
          align: "right",
          render: (_, conta) => <Valor centavos={conta.saldoAtual} />,
        },
        ...colunasSituacao<Conta>({
          aoEditar: (conta) => navigate(`${LISTA}/${conta.id}`),
          extras: (conta) =>
            conta.ativa && (
              <Button
                icon={<Scale className={estilos.icone} aria-hidden />}
                onClick={() => navigate(`/lancamentos/ajustes/novo?conta=${conta.id}`)}
              >
                Ajustar saldo
              </Button>
            ),
          aoAlternarAtiva: ({ id, saldoAtual: _saldo, ...dados }, ativa) =>
            salvar.mutate({ id, dados: { ...dados, ativa } }, avisos(ativa)),
        }),
      ]}
    />
  );
}
