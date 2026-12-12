import {
  type CapaInput,
  FUNDOS_CAPA,
  TAMANHO_MAXIMO_CAPA,
  type UsuarioSessao,
} from "@prumo/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Modal, Segmented, Slider } from "antd";
import { Check, ImageUp, ZoomIn } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { FUNDOS } from "../../components/CapaPerfil.ts";
import { ApiError, api } from "../../lib/http.ts";
import { CHAVE_SESSAO } from "../auth/api.ts";
import { enviarImagem } from "./EscolherAvatar.tsx";
import estilos from "./EscolherCapa.module.css";

type Aba = "fundo" | "imagem";
type Fundo = (typeof FUNDOS_CAPA)[number];

/** A capa gravada tem 1500×500 (3 por 1); a prévia, `PREVIA_L`×`PREVIA_A`. */
const LARGURA = 1500;
const ALTURA = 500;
const PREVIA_L = 480;
const PREVIA_A = 160;

interface Recorte {
  imagem: HTMLImageElement;
  zoom: number;
  /** Deslocamento do centro, em pixels da prévia. */
  x: number;
  y: number;
}

/** Desenha a imagem cobrindo o retângulo, com zoom e deslocamento (o que sobra é cortado). */
function desenhar(canvas: HTMLCanvasElement, r: Recorte, largura: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const altura = largura / 3;
  const escala = Math.max(largura / r.imagem.width, altura / r.imagem.height) * r.zoom;
  const w = r.imagem.width * escala;
  const h = r.imagem.height * escala;
  const proporcao = largura / PREVIA_L;
  ctx.clearRect(0, 0, largura, altura);
  ctx.drawImage(
    r.imagem,
    (largura - w) / 2 + r.x * proporcao,
    (altura - h) / 2 + r.y * proporcao,
    w,
    h,
  );
}

/** Até onde dá para arrastar sem aparecer fundo vazio. */
function limitar(r: Recorte): Recorte {
  const escala = Math.max(PREVIA_L / r.imagem.width, PREVIA_A / r.imagem.height) * r.zoom;
  const folgaX = (r.imagem.width * escala - PREVIA_L) / 2;
  const folgaY = (r.imagem.height * escala - PREVIA_A) / 2;
  return {
    ...r,
    x: Math.max(-folgaX, Math.min(folgaX, r.x)),
    y: Math.max(-folgaY, Math.min(folgaY, r.y)),
  };
}

/** A capa recortada em 1500×500, em WebP (ou JPEG), abaixo de 1 MB. */
async function exportar(r: Recorte): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  desenhar(canvas, r, LARGURA);
  for (const qualidade of [0.86, 0.72, 0.55]) {
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", qualidade));
    const final =
      blob?.type === "image/webp"
        ? blob
        : await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", qualidade));
    if (final && final.size <= TAMANHO_MAXIMO_CAPA) return final;
  }
  throw new ApiError(413, "Não deu para deixar a imagem leve o bastante. Tente outra.");
}

/** A capa atrás da foto: um dos fundos prontos ou uma imagem sua (com recorte e zoom). */
export function EscolherCapa(props: { usuario: UsuarioSessao; aoFechar: () => void }) {
  const { usuario, aoFechar } = props;
  const atual = usuario.capa;
  const [aba, setAba] = useState<Aba>(atual?.tipo === "imagem" ? "imagem" : "fundo");
  const [fundo, setFundo] = useState<Fundo>(atual?.tipo === "fundo" ? atual.fundo : "esmeralda");
  const [recorte, setRecorte] = useState<Recorte | null>(null);
  const [arrastando, setArrastando] = useState<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  useEffect(() => {
    if (canvas.current && recorte) desenhar(canvas.current, recorte, PREVIA_L * 2);
  }, [recorte]);

  const salvar = useMutation({
    mutationFn: async (): Promise<{ usuario: UsuarioSessao }> => {
      if (aba === "imagem") {
        if (!recorte) throw new ApiError(400, "Escolha uma imagem primeiro.");
        return enviarImagem("/api/auth/capa/imagem", await exportar(recorte));
      }
      const capa: CapaInput = { tipo: "fundo", fundo };
      return api("/auth/capa", { method: "PUT", corpo: capa });
    },
    onSuccess: ({ usuario: novo }) => {
      queryClient.setQueryData(CHAVE_SESSAO, novo);
      message.success("Pronto! A capa mudou.");
      aoFechar();
    },
    onError: (erro) => message.error(erro.message),
  });

  function abrirImagem(lista: FileList | null) {
    const escolhido = lista?.[0];
    if (!escolhido) return;
    if (!/^image\/(jpeg|png|webp|gif|avif|bmp)$/.test(escolhido.type)) {
      message.error("Escolha uma imagem (JPG, PNG ou WebP).");
      return;
    }
    const url = URL.createObjectURL(escolhido);
    const imagem = new Image();
    imagem.onload = () => {
      setRecorte({ imagem, zoom: 1, x: 0, y: 0 });
      URL.revokeObjectURL(url);
    };
    imagem.onerror = () => message.error("Não deu para abrir esta imagem.");
    imagem.src = url;
  }

  const mover = (e: PointerEvent) => {
    if (!arrastando || !recorte) return;
    setRecorte(
      limitar({
        ...recorte,
        x: recorte.x + e.clientX - arrastando.x,
        y: recorte.y + e.clientY - arrastando.y,
      }),
    );
    setArrastando({ x: e.clientX, y: e.clientY });
  };

  return (
    <Modal
      open
      title="Capa do perfil"
      onCancel={aoFechar}
      okText="Salvar"
      cancelText="Cancelar"
      onOk={() => salvar.mutate()}
      okButtonProps={{ disabled: aba === "imagem" && !recorte }}
      confirmLoading={salvar.isPending}
      destroyOnHidden
      width={560}
    >
      <Segmented<Aba>
        block
        className={estilos.abas}
        value={aba}
        onChange={setAba}
        options={[
          { value: "fundo", label: "Fundos prontos" },
          { value: "imagem", label: "Imagem sua" },
        ]}
      />

      {aba === "fundo" ? (
        <>
          <div className={estilos.previa} style={{ background: FUNDOS[fundo].css }} aria-hidden />
          <div className={estilos.fundos} role="radiogroup" aria-label="Fundo da capa">
            {FUNDOS_CAPA.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={f === fundo}
                className={f === fundo ? estilos.escolhido : undefined}
                onClick={() => setFundo(f)}
              >
                <span style={{ background: FUNDOS[f].css }}>
                  {f === fundo && <Check aria-hidden />}
                </span>
                {FUNDOS[f].nome}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className={estilos.imagem}>
          <input
            ref={arquivo}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => abrirImagem(e.target.files)}
          />
          {recorte ? (
            <>
              <canvas
                ref={canvas}
                width={PREVIA_L * 2}
                height={PREVIA_A * 2}
                className={estilos.recorte}
                aria-label="Arraste para ajustar a capa"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setArrastando({ x: e.clientX, y: e.clientY });
                }}
                onPointerMove={mover}
                onPointerUp={() => setArrastando(null)}
              />
              <p className={estilos.dica}>Arraste para escolher a parte que aparece.</p>
              <div className={estilos.zoom}>
                <ZoomIn aria-hidden />
                <Slider
                  min={1}
                  max={3}
                  step={0.01}
                  value={recorte.zoom}
                  tooltip={{ open: false }}
                  onChange={(zoom) => setRecorte(limitar({ ...recorte, zoom }))}
                  aria-label="Zoom"
                />
              </div>
              <Button icon={<ImageUp aria-hidden />} onClick={() => arquivo.current?.click()}>
                Escolher outra imagem
              </Button>
            </>
          ) : (
            <button
              type="button"
              className={estilos.soltar}
              onClick={() => arquivo.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                abrirImagem(e.dataTransfer.files);
              }}
            >
              <ImageUp aria-hidden />
              <strong>Escolha uma imagem para a capa</strong>
              <span>ou arraste para cá · de preferência deitada (paisagem)</span>
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
