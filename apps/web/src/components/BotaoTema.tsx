import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import { useTema } from "../app/modo-tema.tsx";

export function BotaoTema() {
  const { escuro, alternar } = useTema();
  const rotulo = escuro ? "Usar tema claro" : "Usar tema escuro";
  return (
    <Tooltip title={rotulo}>
      <Button
        type="text"
        shape="circle"
        aria-label={rotulo}
        icon={escuro ? <SunOutlined /> : <MoonOutlined />}
        onClick={alternar}
      />
    </Tooltip>
  );
}
