import { Empty } from "antd";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";

export function InicioPage() {
  return (
    <>
      <CabecalhoPagina titulo="Início" descricao="Visão geral das suas finanças." />
      <Empty description="Seu painel aparecerá aqui assim que as contas e os lançamentos forem cadastrados." />
    </>
  );
}
