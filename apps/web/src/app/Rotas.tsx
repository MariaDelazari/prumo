import { Button, Result, Spin } from "antd";
import { Navigate, Outlet, Route, Routes } from "react-router";
import { useSessao } from "../features/auth/api.ts";
import { AjusteCadastroPage } from "../features/ajustes/AjusteCadastroPage.tsx";
import { RecorrenciaCadastroPage } from "../features/recorrencias/RecorrenciaCadastroPage.tsx";
import { ImportarExtratoPage } from "../features/importacao/ImportarExtratoPage.tsx";
import { LoginPage } from "../features/auth/LoginPage.tsx";
import { EsqueciSenhaPage, RecuperarSenhaPage } from "../features/auth/RecuperarSenhaPages.tsx";
import { FaturaPage } from "../features/cartoes/FaturaPage.tsx";
import { CategoriaCadastroPage } from "../features/categorias/CategoriaCadastroPage.tsx";
import { SubcategoriaCadastroPage } from "../features/categorias/SubcategoriaCadastroPage.tsx";
import { ConfiguracoesPage } from "../features/configuracoes/ConfiguracoesPage.tsx";
import { DashboardPage } from "../features/dashboard/DashboardPage.tsx";
import { ContaCadastroPage } from "../features/contas/ContaCadastroPage.tsx";
import { FormaPagamentoCadastroPage } from "../features/formas-pagamento/FormaPagamentoCadastroPage.tsx";
import { LancamentoCadastroPage } from "../features/lancamentos/LancamentoCadastroPage.tsx";
import { LancamentosPage } from "../features/lancamentos/LancamentosPage.tsx";
import { TransferenciaCadastroPage } from "../features/transferencias/TransferenciaCadastroPage.tsx";
import { InstituicaoCadastroPage } from "../features/instituicoes/InstituicaoCadastroPage.tsx";
import { PessoaCadastroPage } from "../features/pessoas/PessoaCadastroPage.tsx";
import { RelatoriosPage } from "../features/relatorios/RelatoriosPage.tsx";
import { MetasPage } from "../features/metas/MetasPage.tsx";
import { OrcamentoPage } from "../features/orcamentos/OrcamentoPage.tsx";
import { PessoasPage } from "../features/pessoas/PessoasPage.tsx";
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
        <Route path="/esqueci-senha" element={<EsqueciSenhaPage />} />
      </Route>
      {/* Fora das guardas: o link do e-mail funciona logado ou não. */}
      <Route path="/recuperar-senha" element={<RecuperarSenhaPage />} />
      <Route element={<ExigirSessao logado />}>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="lancamentos" element={<LancamentosPage />} />
          <Route path="lancamentos/importar" element={<ImportarExtratoPage />} />
          <Route path="lancamentos/:id" element={<LancamentoCadastroPage />} />
          <Route path="lancamentos/transferencias/:id" element={<TransferenciaCadastroPage />} />
          <Route path="lancamentos/ajustes/:id" element={<AjusteCadastroPage />} />
          <Route path="lancamentos/faturas/:id" element={<FaturaPage />} />
          <Route path="lancamentos/recorrencias/:id" element={<RecorrenciaCadastroPage />} />
          <Route path="pessoas" element={<PessoasPage />} />
          <Route path="relatorios" element={<RelatoriosPage />} />
          <Route path="orcamento" element={<OrcamentoPage />} />
          <Route path="metas" element={<MetasPage />} />
          <Route path="pessoas/:id" element={<PessoaCadastroPage />} />
          <Route path="configuracoes" element={<Navigate to="/configuracoes/contas" replace />} />
          <Route path="configuracoes/:aba" element={<ConfiguracoesPage />} />
          <Route path="configuracoes/contas/:id" element={<ContaCadastroPage />} />
          <Route
            path="configuracoes/formas-pagamento/:id"
            element={<FormaPagamentoCadastroPage />}
          />
          <Route path="configuracoes/categorias/:id" element={<CategoriaCadastroPage />} />
          <Route path="configuracoes/subcategorias/:id" element={<SubcategoriaCadastroPage />} />
          <Route path="configuracoes/instituicoes/:id" element={<InstituicaoCadastroPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
