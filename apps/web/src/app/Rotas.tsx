import { Button, Result, Spin } from "antd";
import { type ComponentType, lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router";
import { useSessao } from "../features/auth/api.ts";
import { LoginPage } from "../features/auth/LoginPage.tsx";
import { Layout } from "./Layout.tsx";

/** Cada tela vira um arquivo separado, baixado só quando é aberta: o primeiro acesso fica leve. */
function pagina<M>(carregar: () => Promise<M>, nome: keyof M) {
  return lazy(async () => ({ default: (await carregar())[nome] as ComponentType }));
}

const AjusteCadastroPage = pagina(
  () => import("../features/ajustes/AjusteCadastroPage.tsx"),
  "AjusteCadastroPage",
);
const RecorrenciaCadastroPage = pagina(
  () => import("../features/recorrencias/RecorrenciaCadastroPage.tsx"),
  "RecorrenciaCadastroPage",
);
const ImportarExtratoPage = pagina(
  () => import("../features/importacao/ImportarExtratoPage.tsx"),
  "ImportarExtratoPage",
);
const EsqueciSenhaPage = pagina(
  () => import("../features/auth/RecuperarSenhaPages.tsx"),
  "EsqueciSenhaPage",
);
const RecuperarSenhaPage = pagina(
  () => import("../features/auth/RecuperarSenhaPages.tsx"),
  "RecuperarSenhaPage",
);
const FaturaPage = pagina(() => import("../features/cartoes/FaturaPage.tsx"), "FaturaPage");
const CategoriaCadastroPage = pagina(
  () => import("../features/categorias/CategoriaCadastroPage.tsx"),
  "CategoriaCadastroPage",
);
const SubcategoriaCadastroPage = pagina(
  () => import("../features/categorias/SubcategoriaCadastroPage.tsx"),
  "SubcategoriaCadastroPage",
);
const LogDetalhePage = pagina(
  () => import("../features/logs/LogDetalhePage.tsx"),
  "LogDetalhePage",
);
const ConfiguracoesPage = pagina(
  () => import("../features/configuracoes/ConfiguracoesPage.tsx"),
  "ConfiguracoesPage",
);
const DashboardPage = pagina(
  () => import("../features/dashboard/DashboardPage.tsx"),
  "DashboardPage",
);
const ContaCadastroPage = pagina(
  () => import("../features/contas/ContaCadastroPage.tsx"),
  "ContaCadastroPage",
);
const FormaPagamentoCadastroPage = pagina(
  () => import("../features/formas-pagamento/FormaPagamentoCadastroPage.tsx"),
  "FormaPagamentoCadastroPage",
);
const LancamentoCadastroPage = pagina(
  () => import("../features/lancamentos/LancamentoCadastroPage.tsx"),
  "LancamentoCadastroPage",
);
const LancamentosPage = pagina(
  () => import("../features/lancamentos/LancamentosPage.tsx"),
  "LancamentosPage",
);
const TransferenciaCadastroPage = pagina(
  () => import("../features/transferencias/TransferenciaCadastroPage.tsx"),
  "TransferenciaCadastroPage",
);
const InstituicaoCadastroPage = pagina(
  () => import("../features/instituicoes/InstituicaoCadastroPage.tsx"),
  "InstituicaoCadastroPage",
);
const PessoaCadastroPage = pagina(
  () => import("../features/pessoas/PessoaCadastroPage.tsx"),
  "PessoaCadastroPage",
);
const RelatoriosPage = pagina(
  () => import("../features/relatorios/RelatoriosPage.tsx"),
  "RelatoriosPage",
);
const MetasPage = pagina(() => import("../features/metas/MetasPage.tsx"), "MetasPage");
const CaixinhaPage = pagina(() => import("../features/metas/CaixinhaPage.tsx"), "CaixinhaPage");
const MetaCadastroPage = pagina(
  () => import("../features/metas/MetaCadastroPage.tsx"),
  "MetaCadastroPage",
);
const OrcamentoPage = pagina(
  () => import("../features/orcamentos/OrcamentoPage.tsx"),
  "OrcamentoPage",
);
const UsuarioCadastroPage = pagina(
  () => import("../features/usuarios/UsuarioCadastroPage.tsx"),
  "UsuarioCadastroPage",
);
const GruposPage = pagina(() => import("../features/usuarios/GruposPage.tsx"), "GruposPage");
const GrupoCadastroPage = pagina(
  () => import("../features/usuarios/GrupoCadastroPage.tsx"),
  "GrupoCadastroPage",
);
const PerfilPage = pagina(() => import("../features/perfil/PerfilPage.tsx"), "PerfilPage");
const PessoasPage = pagina(() => import("../features/pessoas/PessoasPage.tsx"), "PessoasPage");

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
    <Suspense fallback={<Spin size="large" fullscreen aria-label="Carregando" />}>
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
            <Route path="metas/nova" element={<MetaCadastroPage />} />
            <Route path="metas/:id" element={<CaixinhaPage />} />
            <Route path="metas/:id/editar" element={<MetaCadastroPage />} />
            <Route path="pessoas/:id" element={<PessoaCadastroPage />} />
            <Route path="perfil" element={<PerfilPage />} />
            {/* Senha e 2FA ficavam em Configurações › Segurança; agora estão no Perfil. */}
            <Route path="configuracoes/seguranca" element={<Navigate to="/perfil" replace />} />
            <Route path="configuracoes" element={<ConfiguracoesPage />} />
            <Route path="configuracoes/:aba" element={<ConfiguracoesPage />} />
            <Route path="configuracoes/contas/:id" element={<ContaCadastroPage />} />
            <Route
              path="configuracoes/formas-pagamento/:id"
              element={<FormaPagamentoCadastroPage />}
            />
            <Route path="configuracoes/categorias/:id" element={<CategoriaCadastroPage />} />
            <Route path="configuracoes/subcategorias/:id" element={<SubcategoriaCadastroPage />} />
            <Route path="configuracoes/instituicoes/:id" element={<InstituicaoCadastroPage />} />
            <Route path="configuracoes/usuarios/grupos" element={<GruposPage />} />
            <Route path="configuracoes/logs/:id" element={<LogDetalhePage />} />
            <Route path="configuracoes/usuarios/:id" element={<UsuarioCadastroPage />} />
            <Route path="configuracoes/usuarios/grupos/:id" element={<GrupoCadastroPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
