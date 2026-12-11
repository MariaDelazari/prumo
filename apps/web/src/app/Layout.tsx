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
import { Avatar, Button, Drawer, Grid, Menu, Spin, Tooltip, Typography } from "antd";
import { Suspense, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { BotaoTema } from "../components/BotaoTema.tsx";
import { Marca } from "../components/Marca.tsx";
import { useLogout, useSessao } from "../features/auth/api.ts";
import { SinoAvisos } from "../features/avisos/SinoAvisos.tsx";
import estilos from "./Layout.module.css";

/** O dia a dia; os cadastros ficam em Configurações, no pé do menu. */
const ITENS_MENU = [
  { key: "/", icon: <DashboardOutlined />, label: "Dashboard" },
  { key: "/lancamentos", icon: <SwapOutlined />, label: "Lançamentos" },
  { key: "/pessoas", icon: <TeamOutlined />, label: "Pessoas" },
  { key: "/orcamento", icon: <CalculatorOutlined />, label: "Orçamento" },
  { key: "/metas", icon: <AimOutlined />, label: "Metas" },
  { key: "/relatorios", icon: <BarChartOutlined />, label: "Relatórios" },
];

const ITENS_RODAPE = [{ key: "/configuracoes", icon: <SettingOutlined />, label: "Configurações" }];

/** "/configuracoes/contas/123" mantém "Configurações" destacado no menu. */
function menuAtivo(pathname: string): string {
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
        <aside className={estilos.lateralFixa}>{lateral}</aside>
      ) : (
        <>
          <header className={estilos.topoCelular}>
            <Button
              type="text"
              icon={<MenuOutlined />}
              aria-label="Abrir menu"
              onClick={() => setGavetaAberta(true)}
            />
            <Marca tamanho={26} />
            <span className={estilos.nome}>Prumo</span>
            <span className={estilos.sino}>
              <SinoAvisos />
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

      <main className={estilos.conteudo}>
        {/* Enquanto a tela carrega, o menu continua no lugar. */}
        <Suspense fallback={<Spin className={estilos.carregando} aria-label="Carregando" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}

function Lateral({ comSino, aoNavegar }: { comSino: boolean; aoNavegar: () => void }) {
  const { data: usuario } = useSessao();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const email = usuario?.email ?? "";

  return (
    <div className={estilos.lateral}>
      <div className={estilos.marca}>
        <Marca tamanho={30} />
        <span className={estilos.nome}>Prumo</span>
        {comSino && (
          <span className={estilos.sino}>
            <SinoAvisos />
          </span>
        )}
      </div>

      {[ITENS_MENU, ITENS_RODAPE].map((itens, i) => (
        <Menu
          key={i}
          theme="dark"
          mode="inline"
          selectedKeys={[menuAtivo(pathname)]}
          items={itens}
          className={i === 0 ? estilos.menu : estilos.menuRodape}
          onClick={({ key }) => {
            aoNavegar();
            navigate(key);
          }}
        />
      ))}

      <div className={estilos.conta}>
        <Avatar className={estilos.avatar}>{email.charAt(0).toUpperCase()}</Avatar>
        <Typography.Text ellipsis={{ tooltip: email }} className={estilos.email}>
          {email}
        </Typography.Text>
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
