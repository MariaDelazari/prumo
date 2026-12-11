import {
  codigo2faSchema,
  desativar2faSchema,
  type Inicio2fa,
  type Situacao2fa,
  trocarSenhaSchema,
} from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Form, Input, Skeleton } from "antd";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { api } from "../../lib/http.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import estilos from "./SegurancaAba.module.css";

const CHAVE = ["2fa"];

/** Ligar e desligar o 2FA (código do aplicativo autenticador no login). */
export function SegurancaAba() {
  const queryClient = useQueryClient();
  const { data: situacao, isPending } = useQuery({
    queryKey: CHAVE,
    queryFn: () => api<Situacao2fa>("/auth/2fa"),
  });
  const [inicio, setInicio] = useState<Inicio2fa | null>(null);
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [formAtivar] = Form.useForm<{ codigo: string }>();
  const [formDesativar] = Form.useForm<{ senha: string; codigo: string }>();
  const { message } = App.useApp();
  const atualizar = () => queryClient.invalidateQueries({ queryKey: CHAVE });

  const iniciar = useMutation({
    mutationFn: () => api<Inicio2fa>("/auth/2fa/iniciar", { method: "POST" }),
    onSuccess: setInicio,
    onError: (erro) => message.error(erro.message),
  });
  const ativar = useMutation({
    mutationFn: (codigo: string) =>
      api<{ codigosRecuperacao: string[] }>("/auth/2fa/ativar", {
        method: "POST",
        corpo: { codigo },
      }),
    onSuccess: ({ codigosRecuperacao }) => {
      setCodigos(codigosRecuperacao);
      setInicio(null);
      void atualizar();
    },
    onError: (erro) => message.error(erro.message),
  });
  const desativar = useMutation({
    mutationFn: (dados: { senha: string; codigo: string }) =>
      api<void>("/auth/2fa/desativar", { method: "POST", corpo: dados }),
    onSuccess: () => {
      message.success("2FA desativado.");
      formDesativar.resetFields();
      void atualizar();
    },
    onError: (erro) => message.error(erro.message),
  });

  if (isPending) return <Skeleton active />;

  return (
    <div className={estilos.cartao}>
      <TrocarSenha />
      <SecaoFormulario
        titulo="Verificação em duas etapas (2FA)"
        descricao="Além da senha, o login pede o código do aplicativo autenticador do celular (Google Authenticator, Authy, 1Password...)."
      >
        {codigos && (
          <Alert
            type="success"
            showIcon
            className={estilos.aviso}
            message="2FA ativado. Guarde estes códigos de recuperação agora"
            description={
              <>
                <p>
                  Cada um vale uma vez, se você perder o celular. Eles não aparecem de novo: anote
                  ou salve num lugar seguro.
                </p>
                <ul className={estilos.codigos}>
                  {codigos.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            }
          />
        )}

        {situacao?.ativo ? (
          <>
            <p className={estilos.status}>
              <ShieldCheck aria-hidden /> Ativo. Restam {situacao.codigosRestantes} códigos de
              recuperação.
            </p>
            <Form
              form={formDesativar}
              layout="vertical"
              requiredMark={false}
              onFinish={(valores) => {
                const dados = validarFormulario(formDesativar, desativar2faSchema, valores);
                if (dados) desativar.mutate(dados);
              }}
            >
              <div className={estilos.linha}>
                <Form.Item label="Sua senha" name="senha">
                  <Input.Password autoComplete="current-password" />
                </Form.Item>
                <Form.Item label="Código do aplicativo" name="codigo">
                  <Input autoComplete="one-time-code" inputMode="numeric" />
                </Form.Item>
              </div>
              <Button danger htmlType="submit" loading={desativar.isPending}>
                Desativar 2FA
              </Button>
            </Form>
          </>
        ) : inicio ? (
          <>
            <ol className={estilos.passos}>
              <li>
                No celular, <a href={inicio.endereco}>toque aqui para abrir o aplicativo</a> — ou,
                no app, escolha “inserir chave” e digite:
                <code className={estilos.chave}>{inicio.chave}</code>
              </li>
              <li>Digite abaixo o código de 6 números que o aplicativo mostrar.</li>
            </ol>
            <Form
              form={formAtivar}
              layout="vertical"
              requiredMark={false}
              onFinish={(valores) => {
                const dados = validarFormulario(formAtivar, codigo2faSchema, valores);
                if (dados) ativar.mutate(dados.codigo);
              }}
            >
              <Form.Item label="Código" name="codigo">
                <Input
                  autoFocus
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  className={estilos.campo}
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={ativar.isPending}>
                Ativar
              </Button>
            </Form>
          </>
        ) : (
          <Button type="primary" loading={iniciar.isPending} onClick={() => iniciar.mutate()}>
            Ativar 2FA
          </Button>
        )}
      </SecaoFormulario>
    </div>
  );
}

/** Pede a senha atual; os outros aparelhos saem da conta, este continua. */
function TrocarSenha() {
  const [form] = Form.useForm<{ atual: string; nova: string }>();
  const { message } = App.useApp();
  const trocar = useMutation({
    mutationFn: (dados: { atual: string; nova: string }) =>
      api<void>("/auth/senha", { method: "POST", corpo: dados }),
    onSuccess: () => {
      message.success("Senha trocada. Os outros aparelhos saíram da conta.");
      form.resetFields();
    },
    onError: (erro) => message.error(erro.message),
  });

  return (
    <SecaoFormulario
      titulo="Senha"
      descricao="Prefira uma frase longa e fácil de lembrar. Ao trocar, os outros aparelhos saem da conta."
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={(valores) => {
          const dados = validarFormulario(form, trocarSenhaSchema, valores);
          if (dados) trocar.mutate(dados);
        }}
      >
        <div className={estilos.linha}>
          <Form.Item label="Senha atual" name="atual">
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item label="Nova senha" name="nova">
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        </div>
        <Button type="primary" htmlType="submit" loading={trocar.isPending}>
          Trocar senha
        </Button>
      </Form>
    </SecaoFormulario>
  );
}
