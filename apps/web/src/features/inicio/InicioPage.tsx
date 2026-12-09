import { Empty, Typography } from "antd";

export function InicioPage() {
  return (
    <>
      <Typography.Title level={3}>Início</Typography.Title>
      <Empty description="Seu painel financeiro aparecerá aqui assim que as contas e os lançamentos forem cadastrados." />
    </>
  );
}
