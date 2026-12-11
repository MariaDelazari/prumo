import { type Conta, NOMES_TIPO_CONTA, TIPOS_CONTA } from "@prumo/shared";
import { Scale } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Sigla } from "../../components/Sigla.tsx";
import {
  BotaoIcone,
  colunasSituacao,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { formatarReais } from "../../lib/formatos.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useContas, useExcluirConta, useSalvarConta } from "./api.ts";
import estilos from "./ContasLista.module.css";
import { somar } from "./grupos.ts";
import { ICONES_TIPO_CONTA } from "./tipos.tsx";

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
  const excluir = useExcluirConta();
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
    <>
      <ResumoContas contas={contas} />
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
          isError
            ? { titulo: "Não foi possível carregar as contas", aoTentarDeNovo: refetch }
            : null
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
            render: (_, conta) => {
              const banco = instituicaoDe(conta);
              return (
                <span className={estilos.instituicao}>
                  <Sigla
                    nome={banco?.nome ?? conta.nome}
                    ispb={banco?.ispb}
                    icone={banco ? undefined : ICONES_TIPO_CONTA[conta.tipo]}
                  />
                  <NomeTabela
                    nome={conta.nome}
                    detalhe={[NOMES_TIPO_CONTA[conta.tipo], banco?.nome]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                </span>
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
            exclusao: {
              nome: (conta) => conta.nome,
              excluir: (conta) => excluir.mutateAsync(conta.id),
            },
            aoEditar: (conta) => navigate(`${LISTA}/${conta.id}`),
            extras: (conta) =>
              conta.ativa && (
                <BotaoIcone
                  dica="Ajustar saldo"
                  icone={<Scale aria-hidden />}
                  onClick={() => navigate(`/lancamentos/ajustes/novo?conta=${conta.id}`)}
                />
              ),
            aoAlternarAtiva: ({ id, saldoAtual: _saldo, ...dados }, ativa) =>
              salvar.mutate({ id, dados: { ...dados, ativa } }, avisos(ativa)),
          }),
        ]}
      />
    </>
  );
}

/** Quanto há no total e em cada tipo de conta, e quantas estão no vermelho. */
function ResumoContas({ contas }: { contas: Conta[] | undefined }) {
  const ativas = (contas ?? []).filter((c) => c.ativa);
  if (!ativas.length) return null;
  const negativas = ativas.filter((c) => c.saldoAtual < 0);
  const porTipo = TIPOS_CONTA.map((t) => ({
    tipo: t,
    total: somar(ativas.filter((c) => c.tipo === t)),
    quantas: ativas.filter((c) => c.tipo === t).length,
  })).filter((t) => t.quantas > 0);

  return (
    <div className={estilos.resumo}>
      <div className={estilos.destaque}>
        <small>Saldo total</small>
        <strong>{formatarReais(somar(ativas))}</strong>
        <span>
          {ativas.length === 1 ? "1 conta ativa" : `${ativas.length} contas ativas`}
          {negativas.length > 0 && ` · ${negativas.length} no vermelho`}
        </span>
      </div>
      {porTipo.map((t) => (
        <div key={t.tipo}>
          <small>
            {ICONES_TIPO_CONTA[t.tipo]} {NOMES_TIPO_CONTA[t.tipo]}
          </small>
          <strong className={t.total < 0 ? estilos.negativo : undefined}>
            {formatarReais(t.total)}
          </strong>
          <span>{t.quantas === 1 ? "1 conta" : `${t.quantas} contas`}</span>
        </div>
      ))}
    </div>
  );
}
