import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Skeleton } from "antd";
import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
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

  return (
    <>
      <CabecalhoPagina
        icone={<LayoutDashboard />}
        titulo="Dashboard"
        descricao="Visão geral das suas finanças."
        acoes={
          contas?.length ? (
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
            <ResumoMes />
            <ProximosVencimentos />
            <GastosDoMes />
            <UltimosMeses />
            <CartoesResumo />
            <MetasResumo />
          </div>
        </>
      ) : (
        <Empty description="Cadastre suas contas para ver aqui o seu saldo.">
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => navigate("/configuracoes/contas/nova")}
          >
            Cadastrar conta
          </Button>
        </Empty>
      )}
    </>
  );
}
