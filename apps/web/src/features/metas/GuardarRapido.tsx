import {
  type Meta,
  movimentoMetaSchema,
  progressoMeta,
  type TipoMovimentoMeta,
} from "@prumo/shared";
import { App, Button, Empty, Form, Input, Modal, Segmented } from "antd";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { IconeCategoriaVisual } from "../categorias/visual.tsx";
import { useMetas, useMovimentarMeta } from "./api.ts";
import { corDa, sugestao } from "./componentes.tsx";
import estilos from "./MetasPage.module.css";

interface Valores {
  valor: number | null;
  data: string;
  observacao: string | null;
}

/**
 * Guardar (ou retirar) sem abrir a caixinha: escolhe a caixinha, toca num valor e pronto.
 * Data e observação ficam recolhidas (hoje, sem observação) para o caso comum.
 */
export function GuardarRapido(props: { aberto: boolean; aoFechar: () => void; metaId?: string }) {
  const { aberto, aoFechar } = props;
  const { data: metas = [] } = useMetas();
  const ativas = metas.filter((m) => m.ativa);
  const [escolhida, setEscolhida] = useState<string | undefined>(props.metaId);
  const [tipo, setTipo] = useState<TipoMovimentoMeta>("aporte");
  const [detalhes, setDetalhes] = useState(false);
  const [form] = Form.useForm<Valores>();
  const movimentar = useMovimentarMeta();
  const { message } = App.useApp();
  const dia = hoje();
  // Sem escolha, a primeira caixinha (a mais antiga) já vem marcada.
  const meta = ativas.find((m) => m.id === escolhida) ?? ativas[0];
  const p = meta && progressoMeta(meta, dia);
  const aporte = tipo === "aporte";
  const sugerido = aporte && p ? sugestao(p) : null;
  const atalhos = [
    ...(sugerido ? [{ valor: sugerido, rotulo: `${formatarReais(sugerido)} · falta no mês` }] : []),
    ...[5000, 10000, 20000].map((valor) => ({ valor, rotulo: formatarReais(valor) })),
  ];

  function fechar() {
    form.resetFields();
    setDetalhes(false);
    setTipo("aporte");
    aoFechar();
  }

  function enviar(v: Valores) {
    if (!meta || !p) return;
    const dados = validarFormulario(form, movimentoMetaSchema, {
      tipo,
      valor: v.valor,
      data: v.data || dia,
      observacao: v.observacao || null,
    });
    if (!dados) return;
    movimentar.mutate(
      { id: meta.id, dados },
      {
        onSuccess: (nova: Meta) => {
          const marco = progressoMeta(nova, dia).marco;
          message.success(
            aporte && marco && marco !== p.marco
              ? marco === 100
                ? `Meta alcançada! ${nova.nome} chegou a 100%.`
                : `Você chegou a ${marco}% de ${nova.nome}. Continue assim!`
              : aporte
                ? `Guardado em ${nova.nome}.`
                : `Retirado de ${nova.nome}.`,
          );
          fechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Modal
      open={aberto}
      title={aporte ? "Guardar rápido" : "Retirar rápido"}
      onCancel={fechar}
      destroyOnHidden
      footer={
        meta && (
          <Button
            type="primary"
            danger={!aporte}
            loading={movimentar.isPending}
            onClick={form.submit}
          >
            {aporte ? "Guardar" : "Retirar"}
          </Button>
        )
      }
    >
      {!meta ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Crie uma meta para guardar nela."
        />
      ) : (
        <div className={estilos.rapido}>
          <div className={estilos.escolhas} role="radiogroup" aria-label="Caixinha">
            {ativas.map((m) => {
              const pm = progressoMeta(m, dia);
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={m.id === meta.id}
                  className={m.id === meta.id ? estilos.escolhida : undefined}
                  style={corDa(m)}
                  onClick={() => setEscolhida(m.id)}
                >
                  <IconeCategoriaVisual icone={m.icone} cor={m.cor} tamanho={28} />
                  <span>
                    <strong>{m.nome}</strong>
                    <small>
                      {formatarReais(m.guardado)} · {pm.percentual}%
                    </small>
                  </span>
                </button>
              );
            })}
          </div>

          <Segmented<TipoMovimentoMeta>
            block
            value={tipo}
            onChange={setTipo}
            options={[
              { value: "aporte", label: "Guardar" },
              { value: "retirada", label: "Retirar", disabled: meta.guardado <= 0 },
            ]}
          />

          <Form<Valores>
            form={form}
            layout="vertical"
            requiredMark={false}
            initialValues={{ valor: null, data: dia, observacao: null }}
            onFinish={enviar}
          >
            <Form.Item
              label="Valor"
              name="valor"
              extra={!aporte ? `Na caixinha: ${formatarReais(meta.guardado)}` : undefined}
            >
              <CampoDinheiro />
            </Form.Item>
            {aporte && (
              <div className={estilos.atalhosValor}>
                {atalhos.map((a) => (
                  <button
                    key={a.rotulo}
                    type="button"
                    onClick={() => form.setFieldValue("valor", a.valor)}
                  >
                    {a.rotulo}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className={estilos.maisDetalhes}
              aria-expanded={detalhes}
              onClick={() => setDetalhes(!detalhes)}
            >
              Data e observação <ChevronDown aria-hidden />
            </button>
            {/* Recolhidos, os campos continuam no formulário (hoje, sem observação). */}
            <div hidden={!detalhes}>
              <Form.Item label="Data" name="data">
                <Input type="date" />
              </Form.Item>
              <Form.Item label="Observação" name="observacao">
                <Input maxLength={200} placeholder="Opcional" />
              </Form.Item>
            </div>
          </Form>
        </div>
      )}
    </Modal>
  );
}
