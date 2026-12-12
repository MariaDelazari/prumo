import { App as AntApp, ConfigProvider } from "antd";
import ptBR from "antd/locale/pt_BR";
import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { criarTema } from "./tema.ts";

type Modo = "claro" | "escuro";
export type EscolhaTema = Modo | "sistema";
export type TamanhoTexto = "normal" | "grande" | "maior";

/** Quanto o conteúdo cresce em cada tamanho de texto (o menu lateral fica como está). */
export const ZOOM_TEXTO: Record<TamanhoTexto, number> = { normal: 1, grande: 1.1, maior: 1.2 };

const CHAVE = "prumo:tema";
const CHAVE_TEXTO = "prumo:texto";
const CHAVE_MOVIMENTO = "prumo:movimento";
const sistemaPrefereEscuro = window.matchMedia("(prefers-color-scheme: dark)");

/** O que fica salvo no navegador (cada aparelho tem o seu); sem nada, o padrão. */
function ler<T extends string>(chave: string, validos: readonly T[], padrao: T): T {
  try {
    const valor = localStorage.getItem(chave);
    return validos.includes(valor as T) ? (valor as T) : padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, valor);
  } catch {
    // Navegador sem armazenamento (ex.: janela privada): vale só até fechar.
  }
}

function observarSistema(aviso: () => void) {
  sistemaPrefereEscuro.addEventListener("change", aviso);
  return () => sistemaPrefereEscuro.removeEventListener("change", aviso);
}

interface Conforto {
  escuro: boolean;
  alternar: () => void;
  tema: EscolhaTema;
  definirTema: (tema: EscolhaTema) => void;
  texto: TamanhoTexto;
  definirTexto: (texto: TamanhoTexto) => void;
  /** Sem animações nem transições (para quem se incomoda com movimento). */
  menosMovimento: boolean;
  definirMenosMovimento: (sim: boolean) => void;
}

const ContextoTema = createContext<Conforto | null>(null);

export function ProvedorTema({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState(() => ler<EscolhaTema>(CHAVE, ["claro", "escuro"], "sistema"));
  const [texto, setTexto] = useState(() =>
    ler<TamanhoTexto>(CHAVE_TEXTO, ["grande", "maior"], "normal"),
  );
  const [menosMovimento, setMenosMovimento] = useState(
    () => ler(CHAVE_MOVIMENTO, ["reduzido"], "normal") === "reduzido",
  );
  const sistemaEscuro = useSyncExternalStore(observarSistema, () => sistemaPrefereEscuro.matches);
  const escuro = tema === "sistema" ? sistemaEscuro : tema === "escuro";

  // As variáveis CSS de `global.css` acompanham estes atributos.
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.dataset.tema = escuro ? "escuro" : "claro";
    raiz.dataset.movimento = menosMovimento ? "reduzido" : "normal";
    raiz.style.setProperty("--zoom-conteudo", String(ZOOM_TEXTO[texto]));
  }, [escuro, menosMovimento, texto]);

  function definirTema(novo: EscolhaTema) {
    gravar(CHAVE, novo === "sistema" ? null : novo);
    setTema(novo);
  }

  const conforto: Conforto = {
    escuro,
    alternar: () => definirTema(escuro ? "claro" : "escuro"),
    tema,
    definirTema,
    texto,
    definirTexto: (novo) => {
      gravar(CHAVE_TEXTO, novo === "normal" ? null : novo);
      setTexto(novo);
    },
    menosMovimento,
    definirMenosMovimento: (sim) => {
      gravar(CHAVE_MOVIMENTO, sim ? "reduzido" : null);
      setMenosMovimento(sim);
    },
  };

  const temaAnt = criarTema(escuro);
  return (
    <ContextoTema value={conforto}>
      <ConfigProvider
        theme={{ ...temaAnt, token: { ...temaAnt.token, motion: !menosMovimento } }}
        locale={ptBR}
      >
        <AntApp>{children}</AntApp>
      </ConfigProvider>
    </ContextoTema>
  );
}

export function useTema() {
  const contexto = use(ContextoTema);
  if (!contexto) throw new Error("useTema precisa estar dentro de <ProvedorTema>.");
  return contexto;
}
