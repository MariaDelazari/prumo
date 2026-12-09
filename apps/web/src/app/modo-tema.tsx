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

const CHAVE = "prumo:tema";
const sistemaPrefereEscuro = window.matchMedia("(prefers-color-scheme: dark)");

/** Escolha manual salva no navegador; sem escolha, segue o sistema. */
function lerEscolha(): Modo | null {
  const valor = localStorage.getItem(CHAVE);
  return valor === "claro" || valor === "escuro" ? valor : null;
}

function observarSistema(aviso: () => void) {
  sistemaPrefereEscuro.addEventListener("change", aviso);
  return () => sistemaPrefereEscuro.removeEventListener("change", aviso);
}

const ContextoTema = createContext<{ escuro: boolean; alternar: () => void } | null>(null);

export function ProvedorTema({ children }: { children: ReactNode }) {
  const [escolha, setEscolha] = useState(lerEscolha);
  const sistemaEscuro = useSyncExternalStore(observarSistema, () => sistemaPrefereEscuro.matches);
  const escuro = escolha ? escolha === "escuro" : sistemaEscuro;

  // As variáveis CSS de `global.css` acompanham este atributo.
  useEffect(() => {
    document.documentElement.dataset.tema = escuro ? "escuro" : "claro";
  }, [escuro]);

  function alternar() {
    const novo: Modo = escuro ? "claro" : "escuro";
    localStorage.setItem(CHAVE, novo);
    setEscolha(novo);
  }

  return (
    <ContextoTema value={{ escuro, alternar }}>
      <ConfigProvider theme={criarTema(escuro)} locale={ptBR}>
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
