import { BankOutlined, HomeOutlined, LogoutOutlined, MenuOutlined } from "@ant-design/icons";
import { Button, Drawer, Grid, Layout as AntLayout, Menu, Typography } from "antd";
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
    children: [{ key: "/instituicoes", icon: <BankOutlined />, label: "Instituições" }],
  },
];
const LARGURA_MENU = 232;

/** Telas grandes: menu lateral fixo. Telas menores: menu em gaveta, aberto pelo botão do topo. */
export function Layout() {
  const { data: usuario } = useSessao();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const telaGrande = Grid.useBreakpoint().lg;
  const [gavetaAberta, setGavetaAberta] = useState(false);

  const navegacao = (
    <>
      <div className={estilos.marca}>
        <Marca tamanho={28} />
        <span>Prumo</span>
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[pathname]}
        items={ITENS_MENU}
        onClick={({ key }) => {
          setGavetaAberta(false);
          navigate(key);
        }}
      />
    </>
  );

  return (
    <AntLayout className={estilos.raiz}>
      {telaGrande ? (
        <AntLayout.Sider width={LARGURA_MENU} className={estilos.lateral}>
          {navegacao}
        </AntLayout.Sider>
      ) : (
        <Drawer
          placement="left"
          size={LARGURA_MENU}
          open={gavetaAberta}
          onClose={() => setGavetaAberta(false)}
          closable={false}
          classNames={{ body: estilos.gaveta }}
        >
          {navegacao}
        </Drawer>
      )}

      <AntLayout>
        <AntLayout.Header className={estilos.topo}>
          {!telaGrande && (
            <Button
              type="text"
              icon={<MenuOutlined />}
              aria-label="Abrir menu"
              onClick={() => setGavetaAberta(true)}
            />
          )}
          <div className={estilos.espaco} />
          <Typography.Text type="secondary" ellipsis className={estilos.email}>
            {usuario?.email}
          </Typography.Text>
          <BotaoTema />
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
