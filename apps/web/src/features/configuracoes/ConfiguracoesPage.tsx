import { Tabs } from "antd";
import { CreditCard, Landmark, ListTree, Settings, ShieldCheck, Tags, Wallet } from "lucide-react";
import { Navigate, useNavigate, useParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { SegurancaAba } from "../auth/SegurancaAba.tsx";
import { CategoriasLista } from "../categorias/CategoriasLista.tsx";
import { SubcategoriasLista } from "../categorias/SubcategoriasLista.tsx";
import { ContasLista } from "../contas/ContasLista.tsx";
import { FormasPagamentoLista } from "../formas-pagamento/FormasPagamentoLista.tsx";
import { InstituicoesLista } from "../instituicoes/InstituicoesLista.tsx";
import estilos from "./ConfiguracoesPage.module.css";

/** Cada aba é uma listagem; o cadastro de cada item abre na sua própria tela. */
const ABAS = [
  { key: "contas", rotulo: "Contas", icone: <Wallet />, lista: <ContasLista /> },
  {
    key: "formas-pagamento",
    rotulo: "Formas de pagamento",
    icone: <CreditCard />,
    lista: <FormasPagamentoLista />,
  },
  { key: "categorias", rotulo: "Categorias", icone: <Tags />, lista: <CategoriasLista /> },
  {
    key: "subcategorias",
    rotulo: "Subcategorias",
    icone: <ListTree />,
    lista: <SubcategoriasLista />,
  },
  {
    key: "instituicoes",
    rotulo: "Instituições",
    icone: <Landmark />,
    lista: <InstituicoesLista />,
  },
  { key: "seguranca", rotulo: "Segurança", icone: <ShieldCheck />, lista: <SegurancaAba /> },
];

export function ConfiguracoesPage() {
  const { aba } = useParams();
  const navigate = useNavigate();
  const atual = ABAS.find((a) => a.key === aba);
  if (!atual) return <Navigate to="/configuracoes/contas" replace />;

  return (
    <>
      <CabecalhoPagina
        icone={<Settings />}
        titulo="Configurações"
        descricao="Os cadastros que organizam o seu dinheiro."
      />
      <Tabs
        className={estilos.abas}
        activeKey={atual.key}
        onChange={(chave) => navigate(`/configuracoes/${chave}`)}
        items={ABAS.map((a) => ({
          key: a.key,
          label: (
            <span className={estilos.aba}>
              {a.icone}
              {a.rotulo}
            </span>
          ),
        }))}
      />
      {atual.lista}
    </>
  );
}
