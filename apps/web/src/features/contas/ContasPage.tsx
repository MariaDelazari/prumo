import {
  AppstoreOutlined,
  BankOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  MoreOutlined,
  PlusOutlined,
  RiseOutlined,
  SafetyOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { type Conta, NOMES_TIPO_CONTA, TIPOS_CONTA, type TipoConta } from "@prumo/shared";
import { App, Button, Dropdown, Empty, Result, Skeleton } from "antd";
import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { formatarData, formatarReais } from "../../lib/formatos.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useContas, useExcluirConta } from "./api.ts";
import { ContaModal } from "./ContaModal.tsx";
import estilos from "./ContasPage.module.css";

/** undefined: modal fechado; null: nova conta; objeto: edição. */
type Edicao = Conta | null | undefined;

const ICONES: Record<TipoConta, ReactNode> = {
  corrente: <BankOutlined />,
  poupanca: <SafetyOutlined />,
  investimento: <RiseOutlined />,
  carteira: <WalletOutlined />,
  outra: <AppstoreOutlined />,
};

const somar = (contas: Conta[]) => contas.reduce((total, c) => total + c.saldoInicial, 0);

function Valor({ centavos }: { centavos: number }) {
  return (
    <span className={centavos < 0 ? estilos.negativo : undefined}>{formatarReais(centavos)}</span>
  );
}

/** Contas ativas agrupadas por tipo, na ordem dos tipos; as inativas vão para um grupo no fim. */
function agrupar(contas: Conta[]): { titulo: string; contas: Conta[] }[] {
  const ativas = contas.filter((c) => c.ativa);
  const grupos = TIPOS_CONTA.map((tipo) => ({
    titulo: NOMES_TIPO_CONTA[tipo],
    contas: ativas.filter((c) => c.tipo === tipo),
  }));
  grupos.push({ titulo: "Inativas", contas: contas.filter((c) => !c.ativa) });
  return grupos.filter((g) => g.contas.length > 0);
}

export function ContasPage() {
  const { data: contas, isPending, isError, refetch } = useContas();
  const { data: instituicoes = [] } = useInstituicoes();
  const excluir = useExcluirConta();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const [edicao, setEdicao] = useState<Edicao>(undefined);

  const nomeInstituicao = (id: string | null) => instituicoes.find((i) => i.id === id)?.nome;

  function confirmarExclusao(conta: Conta) {
    modal.confirm({
      title: `Excluir ${conta.nome}?`,
      content: "Se ela já tiver lançamentos, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(conta.id).then(
          () => message.success("Conta excluída."),
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  const acoes = (
    <div className={estilos.acoes}>
      <Dropdown
        trigger={["click"]}
        menu={{
          items: [{ key: "instituicoes", icon: <BankOutlined />, label: "Instituições" }],
          onClick: () => navigate("/contas/instituicoes"),
        }}
      >
        <Button className={estilos.maisAcoes}>
          Mais ações <DownOutlined />
        </Button>
      </Dropdown>
      <Button type="primary" icon={<PlusOutlined />} onClick={() => setEdicao(null)}>
        Nova conta
      </Button>
    </div>
  );

  function conteudo() {
    if (isPending) return <Skeleton active />;
    if (isError) {
      return (
        <Result
          status="warning"
          title="Não foi possível carregar as contas"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }
    if (contas.length === 0) {
      return (
        <Empty
          className={estilos.vazio}
          description="Cadastre suas contas bancárias, poupanças, investimentos e a carteira."
        />
      );
    }

    const ativas = contas.filter((c) => c.ativa);
    const grupos = agrupar(contas);
    return (
      <>
        <section className={estilos.destaque}>
          <span className={estilos.rotulo}>Saldo total</span>
          <strong className={estilos.total}>{formatarReais(somar(ativas))}</strong>
          <span className={estilos.nota}>
            Soma dos saldos iniciais das {ativas.length} {ativas.length === 1 ? "conta" : "contas"}{" "}
            ativas
          </span>
          <div className={estilos.etiquetas}>
            {grupos
              .filter((g) => g.titulo !== "Inativas")
              .map((g) => (
                <span key={g.titulo} className={estilos.etiqueta}>
                  {g.titulo} <strong>{formatarReais(somar(g.contas))}</strong>
                </span>
              ))}
          </div>
        </section>

        {grupos.map((grupo) => (
          <GrupoLista
            key={grupo.titulo}
            titulo={grupo.titulo}
            total={<Valor centavos={somar(grupo.contas)} />}
          >
            {grupo.contas.map((conta) => {
              const instituicao = nomeInstituicao(conta.instituicaoId);
              return (
                <ItemLista
                  key={conta.id}
                  inativo={!conta.ativa}
                  aoAbrir={() => setEdicao(conta)}
                  sigla={
                    instituicao ? (
                      <Sigla nome={instituicao} />
                    ) : (
                      <Sigla nome={conta.nome} icone={ICONES[conta.tipo]} />
                    )
                  }
                  titulo={conta.nome}
                  subtitulo={`${instituicao ?? NOMES_TIPO_CONTA[conta.tipo]} · desde ${formatarData(conta.dataSaldoInicial)}`}
                  valor={<Valor centavos={conta.saldoInicial} />}
                  acoes={
                    <Dropdown
                      trigger={["click"]}
                      menu={{
                        items: [
                          { key: "editar", icon: <EditOutlined />, label: "Editar" },
                          {
                            key: "excluir",
                            icon: <DeleteOutlined />,
                            label: "Excluir",
                            danger: true,
                          },
                        ],
                        onClick: ({ key }) =>
                          key === "editar" ? setEdicao(conta) : confirmarExclusao(conta),
                      }}
                    >
                      <Button
                        type="text"
                        icon={<MoreOutlined />}
                        aria-label={`Ações de ${conta.nome}`}
                      />
                    </Dropdown>
                  }
                />
              );
            })}
          </GrupoLista>
        ))}
      </>
    );
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Contas"
        descricao="Onde o seu dinheiro fica guardado."
        acoes={acoes}
      />
      {conteudo()}
      {edicao !== undefined && <ContaModal conta={edicao} onFechar={() => setEdicao(undefined)} />}
    </>
  );
}
