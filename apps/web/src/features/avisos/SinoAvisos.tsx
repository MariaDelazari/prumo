import type { Aviso } from "@prumo/shared";
import { BellOutlined, CloseOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Empty, Popover } from "antd";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../../lib/http.ts";
import { useSessao } from "../auth/api.ts";
import estilos from "./SinoAvisos.module.css";

/** Sob "lancamentos": pagar, lançar ou mexer no orçamento recarrega os avisos. */
function useTodosAvisos() {
  return useQuery({
    queryKey: ["lancamentos", "avisos"],
    queryFn: () => api<Aviso[]>("/avisos"),
    refetchInterval: 5 * 60_000,
  });
}

/** Um aviso dispensado volta se mudar (outra conta venceu, o valor mudou...). */
const marcaDispensado = (a: Aviso) => `${a.id}|${a.titulo}|${a.detalhe}`;

/** Guarda neste navegador o que a pessoa dispensou (por usuário) e avisa as outras telas. */
function lerDispensados(chave: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(chave) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
const EVENTO = "prumo-avisos-dispensados";

/** Os avisos que a pessoa não dispensou, e como dispensar um (some do sino e do Dashboard). */
export function useAvisos() {
  const consulta = useTodosAvisos();
  const { data: usuario } = useSessao();
  const chave = `prumo-avisos-dispensados-${usuario?.id ?? ""}`;
  const [dispensados, setDispensados] = useState(() => lerDispensados(chave));
  // O sino e o Dashboard ficam sabendo na hora quando o outro dispensa.
  useEffect(() => {
    const atualizar = () => setDispensados(lerDispensados(chave));
    window.addEventListener(EVENTO, atualizar);
    return () => window.removeEventListener(EVENTO, atualizar);
  }, [chave]);

  const avisos = consulta.data?.filter((a) => !dispensados.has(marcaDispensado(a)));
  function dispensar(aviso: Aviso) {
    // Só guarda os que ainda existem: a lista não cresce para sempre.
    const atuais = new Set((consulta.data ?? []).map(marcaDispensado));
    const novos = [...dispensados, marcaDispensado(aviso)].filter((m) => atuais.has(m));
    try {
      localStorage.setItem(chave, JSON.stringify(novos));
    } catch {
      // Sem armazenamento: some só até recarregar a página.
    }
    setDispensados(new Set(novos));
    window.dispatchEvent(new Event(EVENTO));
  }
  return { ...consulta, data: avisos, dispensar };
}

/**
 * O que já foi visto fica guardado neste navegador (por usuário). É só conveniência:
 * se o navegador apagar, os avisos voltam a contar como novos.
 */
function useVistos(usuarioId: string | undefined) {
  const chave = `prumo-avisos-vistos-${usuarioId ?? ""}`;
  const [vistos, setVistos] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(chave) ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  });
  const marcar = (ids: string[]) => {
    setVistos(new Set(ids));
    try {
      localStorage.setItem(chave, JSON.stringify(ids));
    } catch {
      // Sem armazenamento (ex.: janela anônima): continua valendo só nesta visita.
    }
  };
  return [vistos, marcar] as const;
}

const podeNotificar = () => typeof Notification !== "undefined";

/** Sino com o que pede atenção. O número conta só o que é novo; abrir marca como visto. */
export function SinoAvisos() {
  const { data: avisos, dispensar } = useAvisos();
  const { data: usuario } = useSessao();
  const [vistos, marcarVistos] = useVistos(usuario?.id);
  const [aberto, setAberto] = useState(false);
  const [permissao, setPermissao] = useState(() =>
    podeNotificar() ? Notification.permission : "denied",
  );
  const navigate = useNavigate();
  const lista = avisos ?? [];
  const novos = lista.filter((a) => !vistos.has(a.id));

  // Aviso novo com o Prumo aberto vira notificação do sistema (se ela permitiu).
  const notificados = useRef(new Set<string>());
  useEffect(() => {
    if (permissao !== "granted") return;
    for (const aviso of novos) {
      if (notificados.current.has(aviso.id)) continue;
      notificados.current.add(aviso.id);
      new Notification(aviso.titulo, {
        body: aviso.detalhe,
        tag: aviso.id,
        icon: "/icone-192.png",
      });
    }
  }, [novos, permissao]);

  function abrir(estado: boolean) {
    setAberto(estado);
    // Fechar depois de olhar marca tudo como visto.
    if (!estado) marcarVistos(lista.map((a) => a.id));
  }

  const conteudo = (
    <div className={estilos.painel}>
      {!lista.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tudo em dia por aqui." />
      ) : (
        <ul className={estilos.lista}>
          {lista.map((aviso) => (
            <li key={aviso.id}>
              <button
                type="button"
                onClick={() => {
                  abrir(false);
                  navigate(aviso.link);
                }}
              >
                <span className={`${estilos.ponto} ${estilos[aviso.gravidade]}`} />
                <span>
                  <strong>
                    {aviso.titulo}
                    {!vistos.has(aviso.id) && <em className={estilos.novo}>novo</em>}
                  </strong>
                  <small>{aviso.detalhe}</small>
                </span>
              </button>
              <Button
                type="text"
                size="small"
                aria-label="Dispensar aviso"
                className={estilos.dispensar}
                icon={<CloseOutlined />}
                onClick={() => dispensar(aviso)}
              />
            </li>
          ))}
        </ul>
      )}
      {podeNotificar() && permissao === "default" && (
        <Button
          size="small"
          block
          className={estilos.ativar}
          onClick={() => void Notification.requestPermission().then(setPermissao)}
        >
          Avisar também pelo navegador
        </Button>
      )}
    </div>
  );

  return (
    <Popover
      open={aberto}
      onOpenChange={abrir}
      trigger="click"
      placement="bottomLeft"
      title="Avisos"
      content={conteudo}
    >
      <Badge count={novos.length} size="small" offset={[-4, 4]}>
        <Button
          type="text"
          shape="circle"
          aria-label={novos.length ? `Avisos (${novos.length} novos)` : "Avisos"}
          icon={<BellOutlined />}
          className={estilos.sino}
        />
      </Badge>
    </Popover>
  );
}
