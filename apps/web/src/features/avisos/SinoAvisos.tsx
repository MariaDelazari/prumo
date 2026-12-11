import type { Aviso } from "@prumo/shared";
import { BellOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Empty, Popover } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../../lib/http.ts";
import estilos from "./SinoAvisos.module.css";

/** Sob "lancamentos": pagar, lançar ou mexer no orçamento recarrega os avisos. */
function useAvisos() {
  return useQuery({
    queryKey: ["lancamentos", "avisos"],
    queryFn: () => api<Aviso[]>("/avisos"),
    refetchInterval: 15 * 60_000,
  });
}

/** Sino com o que pede atenção: vencidas, o que vence logo, faturas e orçamento. */
export function SinoAvisos() {
  const { data: avisos } = useAvisos();
  const [aberto, setAberto] = useState(false);
  const navigate = useNavigate();
  const total = avisos?.length ?? 0;

  const lista = !total ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tudo em dia por aqui." />
  ) : (
    <ul className={estilos.lista}>
      {avisos?.map((aviso) => (
        <li key={aviso.id}>
          <button
            type="button"
            onClick={() => {
              setAberto(false);
              navigate(aviso.link);
            }}
          >
            <span className={`${estilos.ponto} ${estilos[aviso.gravidade]}`} />
            <span>
              <strong>{aviso.titulo}</strong>
              <small>{aviso.detalhe}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <Popover
      open={aberto}
      onOpenChange={setAberto}
      trigger="click"
      placement="bottomLeft"
      title="Avisos"
      content={lista}
    >
      <Badge count={total} size="small" offset={[-4, 4]}>
        <Button
          type="text"
          shape="circle"
          aria-label={total ? `Avisos (${total})` : "Avisos"}
          icon={<BellOutlined />}
          className={estilos.sino}
        />
      </Badge>
    </Popover>
  );
}
