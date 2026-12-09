import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router";
import { CHAVE_SESSAO } from "../features/auth/api.ts";
import { ApiError } from "../lib/http.ts";
import { ProvedorTema } from "./modo-tema.tsx";
import { Rotas } from "./Rotas.tsx";

const queryClient = new QueryClient({
  // Se qualquer consulta descobrir que a sessão expirou, a tela volta para o login.
  queryCache: new QueryCache({
    onError: (erro) => {
      if (erro instanceof ApiError && erro.status === 401) {
        queryClient.setQueryData(CHAVE_SESSAO, null);
      }
    },
  }),
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ProvedorTema>
        <BrowserRouter>
          <Rotas />
        </BrowserRouter>
      </ProvedorTema>
    </QueryClientProvider>
  );
}
