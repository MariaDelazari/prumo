import { Grid, Tabs } from "antd";
import { CreditCard, Landmark, Settings, Tags, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { useCategorias } from "../categorias/api.ts";
import { CategoriasLista } from "../categorias/CategoriasLista.tsx";
import { useContas } from "../contas/api.ts";
import { ContasLista } from "../contas/ContasLista.tsx";
import { useFormasPagamento } from "../formas-pagamento/api.ts";
import { FormasPagamentoLista } from "../formas-pagamento/FormasPagamentoLista.tsx";
import { useInstituicoes } from "../instituicoes/api.ts";
import { InstituicoesLista } from "../instituicoes/InstituicoesLista.tsx";
import estilos from "./ConfiguracoesPage.module.css";

interface Secao {
  key: string;
  rotulo: string;
  resumo: string;
  icone: ReactNode;
  lista: ReactNode;
  quantidade?: number;
}

/** Quantos itens cada seção tem, para mostrar no menu (as listas já ficam em cache). */
function useSecoes(): Secao[] {
  const contas = useContas().data;
  const formas = useFormasPagamento().data;
  const categorias = useCategorias().data;
  const instituicoes = useInstituicoes().data;

  return [
    {
      key: "contas",
      rotulo: "Contas",
      resumo: "Bancos, carteira e investimentos",
      icone: <Wallet />,
      lista: <ContasLista />,
      quantidade: contas?.length,
    },
    {
      key: "formas-pagamento",
      rotulo: "Formas de pagamento",
      resumo: "PIX, boleto, cartões",
      icone: <CreditCard />,
      lista: <FormasPagamentoLista />,
      quantidade: formas?.length,
    },
    {
      key: "categorias",
      rotulo: "Categorias",
      resumo: "Despesas e receitas",
      icone: <Tags />,
      lista: <CategoriasLista />,
      quantidade: categorias?.filter((c) => !c.paiId).length,
    },
    {
      key: "instituicoes",
      rotulo: "Instituições",
      resumo: "Bancos e cooperativas",
      icone: <Landmark />,
      lista: <InstituicoesLista />,
      quantidade: instituicoes?.length,
    },
  ];
}

/** Cada seção é uma listagem; o cadastro de cada item abre na sua própria tela. */
export function ConfiguracoesPage() {
  const { aba } = useParams();
  const navigate = useNavigate();
  const telaGrande = Grid.useBreakpoint().lg;
  const secoes = useSecoes();
  const atual = secoes.find((s) => s.key === aba);
  if (!atual) return <Navigate to="/configuracoes/contas" replace />;

  const cabecalho = (
    <CabecalhoPagina
      icone={<Settings />}
      titulo="Configurações"
      descricao="Os cadastros que organizam o seu dinheiro."
    />
  );

  // Celular e tablet: abas no topo, como num app.
  if (!telaGrande) {
    return (
      <>
        {cabecalho}
        <Tabs
          className={estilos.abas}
          activeKey={atual.key}
          onChange={(chave) => navigate(`/configuracoes/${chave}`)}
          items={secoes.map((s) => ({
            key: s.key,
            label: (
              <span className={estilos.aba}>
                {s.icone}
                {s.rotulo}
              </span>
            ),
          }))}
        />
        {atual.lista}
      </>
    );
  }

  // Computador: menu de seções à esquerda e o conteúdo ao lado.
  return (
    <>
      {cabecalho}
      <div className={estilos.duasColunas}>
        <nav className={estilos.secoes} aria-label="Seções das configurações">
          {secoes.map((s) => (
            <Link
              key={s.key}
              to={`/configuracoes/${s.key}`}
              className={`${estilos.secao} ${s.key === atual.key ? estilos.ativa : ""}`}
              aria-current={s.key === atual.key ? "page" : undefined}
            >
              <span className={estilos.iconeSecao}>{s.icone}</span>
              <span className={estilos.textosSecao}>
                <strong>{s.rotulo}</strong>
                <small>{s.resumo}</small>
              </span>
              {s.quantidade !== undefined && (
                <span className={estilos.quantidade}>{s.quantidade}</span>
              )}
            </Link>
          ))}
        </nav>
        <section className={estilos.conteudo}>
          <h2 className={estilos.tituloSecao}>{atual.rotulo}</h2>
          {atual.lista}
        </section>
      </div>
    </>
  );
}
