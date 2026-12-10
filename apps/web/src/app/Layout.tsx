import {
  HomeOutlined,
  LogoutOutlined,
  MenuOutlined,
  SettingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Drawer, Grid, Menu, Tooltip, Typography } from "antd";
import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { BotaoTema } from "../components/BotaoTema.tsx";
import { Marca } from "../components/Marca.tsx";
import { useLogout, useSessao } from "../features/auth/api.ts";
import { GRUPOS_PESSOAS } from "../features/pessoas/grupos.ts";
import estilos from "./Layout.module.css";

/** O dia a dia; os cadastros ficam em Configurações, no pé do menu. */
const ITENS_MENU = [
  { key: "/", icon: <HomeOutlined />, label: "Início" },
  {
    key: "pessoas",
    icon: <TeamOutlined />,
    label: "Pessoas",
    children: GRUPOS_PESSOAS.map((g) => ({ key: `/pessoas/${g.chave}`, label: g.rotulo })),
  },
];

const ITENS_RODAPE = [{ key: "/configuracoes", icon: <SettingOutlined />, label: "Configurações" }];

/**
 * Item destacado no menu: "/configuracoes/contas/123" destaca Configurações; em Pessoas,
 * o submenu aberto (no cadastro, o de onde se veio).
 */
function menuAtivo(pathname: string, search: string): string {
  if (pathname.startsWith("/pessoas/cadastro")) {
    return `/pessoas/${new URLSearchParams(search).get("grupo") ?? "todas"}`;
  }
  if (pathname.startsWith("/pessoas/")) return pathname;
  return pathname === "/" ? "/" : `/${pathname.split("/")[1]}`;
}

/** Menu lateral fixo em telas grandes; em telas menores, gaveta aberta pelo topo. */
export function Layout() {
  const telaGrande = Grid.useBreakpoint().lg;
  const [gavetaAberta, setGavetaAberta] = useState(false);

  const lateral = <Lateral aoNavegar={() => setGavetaAberta(false)} />;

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
        <Outlet />
      </main>
    </div>
  );
}

function Lateral({ aoNavegar }: { aoNavegar: () => void }) {
  const { data: usuario } = useSessao();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const email = usuario?.email ?? "";

  return (
    <div className={estilos.lateral}>
      <div className={estilos.marca}>
        <Marca tamanho={30} />
        <span className={estilos.nome}>Prumo</span>
      </div>

      {[ITENS_MENU, ITENS_RODAPE].map((itens, i) => (
        <Menu
          key={i}
          theme="dark"
          mode="inline"
          selectedKeys={[menuAtivo(pathname, search)]}
          defaultOpenKeys={["pessoas"]}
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
