import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Skeleton } from "antd";
import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { useAcesso } from "../auth/permissoes.ts";
import { useContas } from "../contas/api.ts";
import { LancamentoRapido } from "../lancamentos/LancamentoRapido.tsx";
import estilos from "./dashboard.module.css";
import { CartoesResumo, GastosDoMes, MetasResumo, UltimosMeses } from "./Paineis.tsx";
import { ProximosVencimentos } from "./ProximosVencimentos.tsx";
import { ResumoMes } from "./ResumoMes.tsx";
import { ResumoSaldo } from "./ResumoSaldo.tsx";

/** Visão geral: saldo, o mês, o que vence logo, gastos, tendência, cartões e metas. */
export function DashboardPage() {
  const { data: contas, isPending } = useContas();
  const navigate = useNavigate();
  const [rapido, setRapido] = useState(false);
  // Cada painel aparece só para quem tem a área dele.
  const pode = useAcesso();

  return (
    <>
      <CabecalhoPagina
        icone={<LayoutDashboard />}
        titulo="Dashboard"
        descricao="Visão geral das suas finanças."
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
          <ResumoSaldo contas={contas} />
          <div className={estilos.grade}>
            {pode("lancamentos") && <ResumoMes />}
            {pode("lancamentos") && <ProximosVencimentos />}
            {pode("relatorios") && <GastosDoMes />}
            {pode("relatorios") && <UltimosMeses />}
            <CartoesResumo />
            {pode("planejamento") && <MetasResumo />}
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
