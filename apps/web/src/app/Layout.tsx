import { HomeOutlined, LogoutOutlined } from "@ant-design/icons";
import { Button, Layout as AntLayout, Menu, Typography } from "antd";
import { Outlet, useLocation, useNavigate } from "react-router";
import { Marca } from "../components/Marca.tsx";
import { useLogout, useSessao } from "../features/auth/api.ts";
import estilos from "./Layout.module.css";

const ITENS_MENU = [{ key: "/", icon: <HomeOutlined />, label: "Início" }];

export function Layout() {
  const { data: usuario } = useSessao();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <AntLayout className={estilos.raiz}>
      <AntLayout.Sider breakpoint="lg" collapsedWidth={0} width={232}>
        <div className={estilos.marca}>
          <Marca tamanho={28} />
          <span>Prumo</span>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[pathname]}
          items={ITENS_MENU}
          onClick={({ key }) => navigate(key)}
        />
      </AntLayout.Sider>

      <AntLayout>
        <AntLayout.Header className={estilos.topo}>
          <Typography.Text type="secondary" ellipsis>
            {usuario?.email}
          </Typography.Text>
          <Button
            type="text"
            icon={<LogoutOutlined />}
            loading={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Sair
          </Button>
        </AntLayout.Header>
        <AntLayout.Content className={estilos.conteudo}>
          <Outlet />
        </AntLayout.Content>
      </AntLayout>
    </AntLayout>
  );
}
