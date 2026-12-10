import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Skeleton } from "antd";
import { House } from "lucide-react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { useContas } from "../contas/api.ts";
import { ResumoSaldo } from "./ResumoSaldo.tsx";

export function InicioPage() {
  const { data: contas, isPending } = useContas();
  const navigate = useNavigate();

  return (
    <>
      <CabecalhoPagina
        icone={<House />}
        titulo="Início"
        descricao="Visão geral das suas finanças."
      />
      {isPending ? (
        <Skeleton active />
      ) : contas?.length ? (
        <ResumoSaldo contas={contas} />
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
