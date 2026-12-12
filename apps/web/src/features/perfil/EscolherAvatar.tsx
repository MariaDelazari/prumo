import {
  type AvatarInput,
  CORES_AVATAR,
  ICONES_AVATAR,
  TAMANHO_MAXIMO_FOTO,
  type UsuarioSessao,
} from "@prumo/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Modal, Segmented, Slider } from "antd";
import { ImageUp, ZoomIn } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { AvatarUsuario, DEGRADES, ICONES, iniciais } from "../../components/AvatarUsuario.tsx";
import { ApiError, api } from "../../lib/http.ts";
import { CHAVE_SESSAO } from "../auth/api.ts";
import estilos from "./EscolherAvatar.module.css";

type Aba = "foto" | "icone" | "iniciais";
type Cor = (typeof CORES_AVATAR)[number];
type Icone = (typeof ICONES_AVATAR)[number];

/** Lado da foto gravada; a prévia do recorte tem `PREVIA` pixels. */
const LADO = 320;
const PREVIA = 220;

interface Recorte {
  imagem: HTMLImageElement;
  zoom: number;
  /** Deslocamento do centro, em pixels da prévia. */
  x: number;
  y: number;
}

/** Desenha a imagem cobrindo o quadrado, com zoom e deslocamento (o que sobra é cortado). */
function desenhar(canvas: HTMLCanvasElement, r: Recorte, lado: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const escala = Math.max(lado / r.imagem.width, lado / r.imagem.height) * r.zoom;
  const largura = r.imagem.width * escala;
  const altura = r.imagem.height * escala;
  const proporcao = lado / PREVIA;
  ctx.clearRect(0, 0, lado, lado);
  ctx.drawImage(
    r.imagem,
    (lado - largura) / 2 + r.x * proporcao,
    (lado - altura) / 2 + r.y * proporcao,
    largura,
    altura,
  );
}

/** Até onde dá para arrastar sem aparecer fundo vazio. */
function limitar(r: Recorte): Recorte {
  const escala = Math.max(PREVIA / r.imagem.width, PREVIA / r.imagem.height) * r.zoom;
  const folgaX = (r.imagem.width * escala - PREVIA) / 2;
  const folgaY = (r.imagem.height * escala - PREVIA) / 2;
  return {
    ...r,
    x: Math.max(-folgaX, Math.min(folgaX, r.x)),
    y: Math.max(-folgaY, Math.min(folgaY, r.y)),
  };
}

/** A foto recortada em 320×320, em WebP (ou JPEG), abaixo de 400 KB. */
async function exportar(r: Recorte): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = LADO;
  canvas.height = LADO;
  desenhar(canvas, r, LADO);
  for (const qualidade of [0.88, 0.75, 0.6]) {
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", qualidade));
    // Navegador sem WebP devolve PNG: aí vai JPEG.
    const final =
      blob?.type === "image/webp"
        ? blob
        : await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", qualidade));
    if (final && final.size <= TAMANHO_MAXIMO_FOTO) return final;
  }
  throw new ApiError(413, "Não deu para deixar a foto leve o bastante. Tente outra imagem.");
}

/** Manda a imagem crua (foto ou capa) e devolve o usuário atualizado. */
export async function enviarImagem(
  caminho: "/api/auth/foto" | "/api/auth/capa/imagem",
  blob: Blob,
): Promise<{ usuario: UsuarioSessao }> {
  const resposta = await fetch(caminho, {
    method: "PUT",
    headers: { "Content-Type": blob.type },
    body: blob,
  }).catch(() => {
    throw new ApiError(0, "Sem conexão com o servidor. Verifique sua internet.");
  });
  const dados = (await resposta.json().catch(() => null)) as {
    usuario?: UsuarioSessao;
    mensagem?: string;
  } | null;
  if (!resposta.ok || !dados?.usuario) {
    throw new ApiError(resposta.status, dados?.mensagem ?? "Não foi possível enviar a imagem.");
  }
  return { usuario: dados.usuario };
}

/**
 * Trocar como você aparece: uma foto sua (com recorte e zoom), um ícone ou as iniciais,
 * cada um com prévia na hora.
 */
export function EscolherAvatar(props: { usuario: UsuarioSessao; aoFechar: () => void }) {
  const { usuario, aoFechar } = props;
  const atual = usuario.avatar;
  const [aba, setAba] = useState<Aba>(atual?.tipo ?? "foto");
  const [cor, setCor] = useState<Cor>(atual && atual.tipo !== "foto" ? atual.cor : "esmeralda");
  const [icone, setIcone] = useState<Icone>(atual?.tipo === "icone" ? atual.icone : "sorriso");
  const [recorte, setRecorte] = useState<Recorte | null>(null);
  const [arrastando, setArrastando] = useState<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  useEffect(() => {
    if (canvas.current && recorte) desenhar(canvas.current, recorte, PREVIA * 2);
  }, [recorte]);

  const salvar = useMutation({
    mutationFn: async (): Promise<{ usuario: UsuarioSessao }> => {
      if (aba === "foto") {
        if (!recorte) throw new ApiError(400, "Escolha uma imagem primeiro.");
        return enviarImagem("/api/auth/foto", await exportar(recorte));
      }
      const avatar: AvatarInput =
        aba === "icone" ? { tipo: "icone", icone, cor } : { tipo: "iniciais", cor };
      return api("/auth/avatar", { method: "PUT", corpo: avatar });
    },
    onSuccess: ({ usuario: novo }) => {
      queryClient.setQueryData(CHAVE_SESSAO, novo);
      void queryClient.invalidateQueries({ queryKey: ["usuarios"] });
      message.success("Pronto! Sua foto do perfil mudou.");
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

  // A prévia grande mostra exatamente o que vai ficar.
  const previa =
    aba === "foto" ? null : (
      <AvatarUsuario
        usuario={{
          ...usuario,
          avatar: aba === "icone" ? { tipo: "icone", icone, cor } : { tipo: "iniciais", cor },
        }}
        tamanho={120}
      />
    );

  return (
    <Modal
      open
      title="Sua foto do perfil"
      onCancel={aoFechar}
      okText="Salvar"
      cancelText="Cancelar"
      onOk={() => salvar.mutate()}
      okButtonProps={{ disabled: aba === "foto" && !recorte }}
      confirmLoading={salvar.isPending}
      destroyOnHidden
      width={460}
    >
      <Segmented<Aba>
        block
        className={estilos.abas}
        value={aba}
        onChange={setAba}
        options={[
          { value: "foto", label: "Foto" },
          { value: "icone", label: "Ícone" },
          { value: "iniciais", label: "Iniciais" },
        ]}
      />

      {aba === "foto" ? (
        <div className={estilos.foto}>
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
                width={PREVIA * 2}
                height={PREVIA * 2}
                className={estilos.recorte}
                style={{ width: PREVIA, height: PREVIA }}
                aria-label="Arraste para ajustar a foto"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setArrastando({ x: e.clientX, y: e.clientY });
                }}
                onPointerMove={mover}
                onPointerUp={() => setArrastando(null)}
              />
              <p className={estilos.dica}>Arraste para centralizar e use o zoom.</p>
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
              <strong>Escolha uma foto sua</strong>
              <span>ou arraste a imagem para cá · JPG, PNG ou WebP</span>
            </button>
          )}
        </div>
      ) : (
        <div className={estilos.estilo}>
          <div className={estilos.previa}>{previa}</div>
          {aba === "icone" && (
            <div className={estilos.icones} role="radiogroup" aria-label="Ícone">
              {ICONES_AVATAR.map((i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={i === icone}
                  aria-label={i}
                  className={i === icone ? estilos.escolhido : undefined}
                  onClick={() => setIcone(i)}
                >
                  {ICONES[i]}
                </button>
              ))}
            </div>
          )}
          <div className={estilos.cores} role="radiogroup" aria-label="Cor">
            {CORES_AVATAR.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === cor}
                aria-label={c}
                className={c === cor ? estilos.escolhido : undefined}
                style={{
                  background: `linear-gradient(135deg, ${DEGRADES[c][0]}, ${DEGRADES[c][1]})`,
                }}
                onClick={() => setCor(c)}
              >
                {aba === "iniciais" && iniciais(usuario.apelido || usuario.nome)}
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
