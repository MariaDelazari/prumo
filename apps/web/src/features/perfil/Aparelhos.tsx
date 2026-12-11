import type { Aparelho } from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Skeleton } from "antd";
import { Laptop, Smartphone } from "lucide-react";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { api } from "../../lib/http.ts";
import estilos from "./PerfilPage.module.css";

const CHAVE = ["aparelhos"];

/** "há 5 minutos", "há 2 dias", pelo último uso. */
function quando(iso: string): string {
  const minutos = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutos < 2) return "agora";
  if (minutos < 60) return `há ${minutos} minutos`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return horas === 1 ? "há 1 hora" : `há ${horas} horas`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? "ontem" : `há ${dias} dias`;
}

const celular = (a: Aparelho) => /iPhone|Android|iPad/.test(a.aparelho);

/** Onde a sua conta está aberta, para tirar um aparelho que você não reconhece. */
export function Aparelhos() {
  const queryClient = useQueryClient();
  const { message, modal } = App.useApp();
  const { data: aparelhos, isPending } = useQuery({
    queryKey: CHAVE,
    queryFn: () => api<Aparelho[]>("/auth/aparelhos"),
  });
  const encerrar = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) await api<void>(`/auth/aparelhos/${id}`, { method: "DELETE" });
    },
    onSuccess: (_, ids) => {
      message.success(
        ids.length === 1 ? "O aparelho saiu da conta." : "Os outros aparelhos saíram.",
      );
      void queryClient.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (erro) => message.error(erro.message),
  });
  const outros = (aparelhos ?? []).filter((a) => !a.atual);

  return (
    <SecaoFormulario
      titulo="Aparelhos conectados"
      descricao="Onde a sua conta está aberta. Não reconhece algum? Tire ele e troque a senha."
    >
      {isPending ? (
        <Skeleton active paragraph={{ rows: 2 }} />
      ) : (
        <>
          <ul className={estilos.aparelhos}>
            {aparelhos?.map((a) => (
              <li key={a.id}>
                {celular(a) ? <Smartphone aria-hidden /> : <Laptop aria-hidden />}
                <span>
                  <strong>
                    {a.aparelho}
                    {a.atual && <em className={estilos.este}>este aparelho</em>}
                  </strong>
                  <small>
                    {a.atual ? "Em uso agora" : `Usado ${quando(a.ultimoUsoEm)}`}
                    {a.ip && ` · IP ${a.ip}`}
                  </small>
                </span>
                {!a.atual && (
                  <Button
                    size="small"
                    loading={encerrar.isPending && encerrar.variables?.includes(a.id)}
                    onClick={() => encerrar.mutate([a.id])}
                  >
                    Sair
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {outros.length > 1 && (
            <Button
              danger
              className={estilos.sairOutros}
              onClick={() =>
                modal.confirm({
                  title: "Sair de todos os outros aparelhos?",
                  content: "Só este continua com a conta aberta.",
                  okText: "Sair dos outros",
                  okButtonProps: { danger: true },
                  cancelText: "Cancelar",
                  onOk: () => encerrar.mutateAsync(outros.map((a) => a.id)),
                })
              }
            >
              Sair de todos os outros
            </Button>
          )}
        </>
      )}
    </SecaoFormulario>
  );
}
