import { Button, Result, Spin } from "antd";
import { Navigate, Outlet, Route, Routes } from "react-router";
import { useSessao } from "../features/auth/api.ts";
import { LoginPage } from "../features/auth/LoginPage.tsx";
import { CategoriasPage } from "../features/categorias/CategoriasPage.tsx";
import { ContasPage } from "../features/contas/ContasPage.tsx";
import { FormasPagamentoPage } from "../features/formas-pagamento/FormasPagamentoPage.tsx";
import { InicioPage } from "../features/inicio/InicioPage.tsx";
import { InstituicoesPage } from "../features/instituicoes/InstituicoesPage.tsx";
import { Layout } from "./Layout.tsx";

/** Só deixa passar quem tem (rotas protegidas) ou não tem (login) sessão. */
function ExigirSessao({ logado }: { logado: boolean }) {
  const { data: usuario, isPending, isError, refetch } = useSessao();

  if (isPending) {
    return <Spin size="large" fullscreen aria-label="Carregando" />;
  }
  if (isError) {
    return (
      <Result
        status="warning"
        title="Não foi possível conectar ao Prumo"
        subTitle="Verifique sua conexão e tente novamente."
        extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
      />
    );
  }
  if (logado && !usuario) return <Navigate to="/login" replace />;
  if (!logado && usuario) return <Navigate to="/" replace />;
  return <Outlet />;
}

export function Rotas() {
  return (
    <Routes>
      <Route element={<ExigirSessao logado={false} />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<ExigirSessao logado />}>
        <Route element={<Layout />}>
          <Route index element={<InicioPage />} />
          <Route path="contas" element={<ContasPage />} />
          <Route path="categorias" element={<CategoriasPage />} />
          <Route path="contas/instituicoes" element={<InstituicoesPage />} />
          <Route path="contas/formas-pagamento" element={<FormasPagamentoPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
