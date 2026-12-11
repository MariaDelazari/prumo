import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Skeleton } from "antd";
import { LayoutDashboard } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { useSessao } from "../auth/api.ts";
import { useAcesso } from "../auth/permissoes.ts";
import { useCartoes } from "../cartoes/api.ts";
import { useContas } from "../contas/api.ts";
import { useMetas } from "../metas/api.ts";
import { LancamentoRapido } from "../lancamentos/LancamentoRapido.tsx";
import estilos from "./dashboard.module.css";
import { CartoesResumo, GastosDoMes, MetasResumo, UltimosMeses } from "./Paineis.tsx";
import { Atencao, Contas, GastosExtremos } from "./PaineisNovos.tsx";
import { ProximosVencimentos } from "./ProximosVencimentos.tsx";
import { ResumoMes } from "./ResumoMes.tsx";
import { ResumoSaldo } from "./ResumoSaldo.tsx";

function saudacao(): string {
  const hora = new Date().getHours();
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

const hojePorExtenso = () => {
  const texto = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Visão geral: o que pede atenção, saldo, o mês, o que vence, gastos, tendência e o resto. */
export function DashboardPage() {
  const { data: contas, isPending } = useContas();
  const { data: usuario } = useSessao();
  const navigate = useNavigate();
  const [rapido, setRapido] = useState(false);
  // Cada painel aparece só para quem tem a área dele.
  const pode = useAcesso();
  const primeiroNome = usuario?.apelido || usuario?.nome.split(" ")[0];
  const { data: cartoes } = useCartoes();
  const { data: metas } = useMetas({ ativo: pode("planejamento") });

  // Na ordem da tela; "largo" ocupa duas colunas. A grade encaixa para não sobrar buraco.
  const paineis: { chave: string; largo?: boolean; mostrar: boolean; conteudo: ReactNode }[] = [
    { chave: "mes", mostrar: pode("lancamentos"), conteudo: <ResumoMes /> },
    { chave: "vencimentos", mostrar: pode("lancamentos"), conteudo: <ProximosVencimentos /> },
    { chave: "gastos", mostrar: pode("relatorios"), conteudo: <GastosDoMes /> },
    { chave: "meses", largo: true, mostrar: pode("relatorios"), conteudo: <UltimosMeses /> },
    { chave: "gastos-extremos", mostrar: pode("lancamentos"), conteudo: <GastosExtremos /> },
    { chave: "contas", mostrar: true, conteudo: <Contas contas={contas ?? []} /> },
    { chave: "cartoes", mostrar: !!cartoes?.length, conteudo: <CartoesResumo /> },
    {
      chave: "metas",
      mostrar: pode("planejamento") && !!metas?.some((m) => m.ativa),
      conteudo: <MetasResumo />,
    },
  ];
  const visiveis = paineis.filter((p) => p.mostrar);
  // A última linha sempre fecha: o último painel estica para ocupar o que sobrou dela.
  const ocupa = (colunas: number) =>
    visiveis.reduce((soma, p) => soma + (p.largo ? 2 : 1), 0) % colunas;
  const ultimoLargo = !!visiveis.at(-1)?.largo;
  const fim = [
    ocupa(3) === 1 || (ocupa(3) === 2 && ultimoLargo)
      ? estilos.fim3cheio
      : ocupa(3) === 2
        ? estilos.fim3largo
        : "",
    ocupa(2) === 1 ? estilos.fim2cheio : "",
  ].join(" ");

  return (
    <>
      <CabecalhoPagina
        icone={<LayoutDashboard />}
        titulo={primeiroNome ? `${saudacao()}, ${primeiroNome}` : "Dashboard"}
        descricao={hojePorExtenso()}
        acoes={
          contas?.length && pode("lancamentos", "editar") ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setRapido(true)}>
              Lançamento rápido
            </Button>
          ) : undefined
        }
      />
      <LancamentoRapido aberto={rapido} aoFechar={() => setRapido(false)} />
      {isPending ? (
        <Skeleton active />
      ) : contas?.length ? (
        <>
          {pode("lancamentos") && <Atencao />}
          <ResumoSaldo contas={contas} />
          <div className={estilos.grade}>
            {visiveis.map((p, i) => (
              <div
                key={p.chave}
                className={`${p.largo ? estilos.largo : ""} ${i === visiveis.length - 1 ? fim : ""}`}
              >
                {p.conteudo}
              </div>
            ))}
          </div>
        </>
      ) : (
        <Empty
          description={
            pode("cadastros", "editar")
              ? "Cadastre suas contas para ver aqui o seu saldo."
              : "Você ainda não tem contas. Peça a quem administra o Prumo para liberar os cadastros."
          }
        >
          {pode("cadastros", "editar") && (
            <Button
              type="primary"
              size="large"
              icon={<PlusOutlined />}
              onClick={() => navigate("/configuracoes/contas/nova")}
            >
              Cadastrar conta
            </Button>
          )}
        </Empty>
      )}
    </>
  );
}
