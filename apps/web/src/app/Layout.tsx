import {
  HomeOutlined,
  LogoutOutlined,
  MenuOutlined,
  TagsOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Drawer, Grid, Menu, Tooltip, Typography } from "antd";
import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { BotaoTema } from "../components/BotaoTema.tsx";
import { Marca } from "../components/Marca.tsx";
import { useLogout, useSessao } from "../features/auth/api.ts";
import estilos from "./Layout.module.css";

const ITENS_MENU = [
  { key: "/", icon: <HomeOutlined />, label: "Início" },
  {
    type: "group" as const,
    label: "Cadastros",
    children: [
      // Cadastros auxiliares (ex.: instituições) ficam em "Mais ações" da tela de contexto.
      { key: "/contas", icon: <WalletOutlined />, label: "Contas" },
      { key: "/categorias", icon: <TagsOutlined />, label: "Categorias" },
    ],
  },
];

/** "/contas/instituicoes" mantém "Contas" destacado no menu. */
function menuAtivo(pathname: string): string {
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
  const { pathname } = useLocation();
  const email = usuario?.email ?? "";

  return (
    <div className={estilos.lateral}>
      <div className={estilos.marca}>
        <Marca tamanho={30} />
        <span className={estilos.nome}>Prumo</span>
      </div>

      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[menuAtivo(pathname)]}
        items={ITENS_MENU}
        className={estilos.menu}
        onClick={({ key }) => {
          aoNavegar();
          navigate(key);
        }}
      />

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
