import {
  BarChartOutlined,
  CalculatorOutlined,
  DashboardOutlined,
  LogoutOutlined,
  MenuOutlined,
  AimOutlined,
  SettingOutlined,
  SwapOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { Button, Drawer, Grid, Menu, Result, Spin, Tooltip, Typography } from "antd";
import { Suspense, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { AvatarUsuario } from "../components/AvatarUsuario.tsx";
import { BotaoTema } from "../components/BotaoTema.tsx";
import { Marca } from "../components/Marca.tsx";
import { useLogout, useSessao } from "../features/auth/api.ts";
import { areaDoCaminho, useAcesso } from "../features/auth/permissoes.ts";
import { SinoAvisos } from "../features/avisos/SinoAvisos.tsx";
import estilos from "./Layout.module.css";

/** O dia a dia; os cadastros ficam em Configurações, no pé do menu. */
const ITENS_MENU = [
  { key: "/", icon: <DashboardOutlined />, label: "Dashboard" },
  {
    key: "/lancamentos",
    icon: <SwapOutlined />,
    label: "Lançamentos",
    children: [
      { key: "/lancamentos?filtro=pagar", label: "Contas a pagar" },
      { key: "/lancamentos?filtro=receber", label: "Contas a receber" },
      { key: "/lancamentos?filtro=todos", label: "Todos os lançamentos" },
    ],
  },
  { key: "/pessoas", icon: <TeamOutlined />, label: "Pessoas" },
  { key: "/orcamento", icon: <CalculatorOutlined />, label: "Orçamento" },
  { key: "/metas", icon: <AimOutlined />, label: "Metas" },
  { key: "/relatorios", icon: <BarChartOutlined />, label: "Relatórios" },
];

const ITENS_RODAPE = [{ key: "/configuracoes", icon: <SettingOutlined />, label: "Configurações" }];

/**
 * "/configuracoes/contas/123" mantém "Configurações" destacado no menu. Em Lançamentos, o
 * destaque segue a lista aberta (a pagar, a receber ou todos).
 */
function menuAtivo(pathname: string, search: string): string {
  if (pathname === "/lancamentos") {
    const filtro = new URLSearchParams(search).get("filtro");
    return `/lancamentos?filtro=${filtro === "pagar" || filtro === "receber" ? filtro : "todos"}`;
  }
  return pathname === "/" ? "/" : `/${pathname.split("/")[1]}`;
}

/** Menu lateral fixo em telas grandes; em telas menores, gaveta aberta pelo topo. */
export function Layout() {
  const telaGrande = Grid.useBreakpoint().lg;
  const [gavetaAberta, setGavetaAberta] = useState(false);

  // No celular o sino fica no topo, não dentro da gaveta.
  const lateral = <Lateral comSino={!!telaGrande} aoNavegar={() => setGavetaAberta(false)} />;

  return (
    <div className={estilos.raiz}>
      {telaGrande ? (
        <aside className={estilos.lateralFixa} data-sem-impressao>
          {lateral}
        </aside>
      ) : (
        <>
          <header className={estilos.topoCelular} data-sem-impressao>
            <Button
              type="text"
              icon={<MenuOutlined />}
              aria-label="Abrir menu"
              onClick={() => setGavetaAberta(true)}
            />
            <Marca tamanho={26} />
            <span className={estilos.nome}>Prumo</span>
            <span className={estilos.sino}>
              <SinoComAcesso />
            </span>
          </header>
          <Drawer
            placement="left"
            size={260}
            open={gavetaAberta}
            onClose={() => setGavetaAberta(false)}
            closable={false}
            classNames={{ body: estilos.gaveta }}
          >
            {lateral}
          </Drawer>
        </>
      )}

      <main className={estilos.conteudo} data-impressao="conteudo">
        {/* Enquanto a tela carrega, o menu continua no lugar. */}
        <Suspense fallback={<Spin className={estilos.carregando} aria-label="Carregando" />}>
          <ConteudoLiberado />
        </Suspense>
      </main>
    </div>
  );
}

/** O sino mostra avisos de lançamentos: só para quem vê essa área. */
function SinoComAcesso() {
  return useAcesso()("lancamentos") ? <SinoAvisos /> : null;
}

/** Telas de áreas que o grupo do usuário não libera ficam fechadas (a API recusa também). */
function ConteudoLiberado() {
  const { pathname } = useLocation();
  if (useAcesso()(areaDoCaminho(pathname))) return <Outlet />;
  return (
    <Result
      status="403"
      title="Sem acesso a esta área"
      subTitle="O seu grupo de permissões não libera esta tela. Fale com quem administra o Prumo."
    />
  );
}

function Lateral({ comSino, aoNavegar }: { comSino: boolean; aoNavegar: () => void }) {
  const { data: usuario } = useSessao();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const pode = useAcesso();
  const nome = usuario?.apelido || usuario?.nome || usuario?.email || "";
  const menu = ITENS_MENU.filter((item) => pode(areaDoCaminho(item.key)));

  return (
    <div className={estilos.lateral}>
      <div className={estilos.marca}>
        <Marca tamanho={30} />
        <span className={estilos.nome}>Prumo</span>
        {comSino && (
          <span className={estilos.sino}>
            <SinoComAcesso />
          </span>
        )}
      </div>

      {[menu, ITENS_RODAPE].map((itens, i) => (
        <Menu
          key={i}
          theme="dark"
          mode="inline"
          selectedKeys={[menuAtivo(pathname, search)]}
          // Lançamentos já vem aberto: são as telas mais usadas.
          defaultOpenKeys={["/lancamentos"]}
          items={itens}
          className={i === 0 ? estilos.menu : estilos.menuRodape}
          onClick={({ key }) => {
            aoNavegar();
            navigate(key);
          }}
        />
      ))}

      <div className={estilos.conta}>
        <Link
          to="/perfil"
          className={estilos.perfil}
          aria-label="Abrir meu perfil"
          onClick={aoNavegar}
        >
          {usuario && <AvatarUsuario usuario={usuario} tamanho={34} />}
          <Typography.Text ellipsis={{ tooltip: usuario?.email }} className={estilos.email}>
            {nome}
          </Typography.Text>
        </Link>
        <div className={estilos.acoesConta}>
          <BotaoTema />
          <Tooltip title="Sair">
            <Button
              type="text"
              shape="circle"
              aria-label="Sair"
              icon={<LogoutOutlined />}
              loading={logout.isPending}
              onClick={() => logout.mutate()}
            />
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
