import { NOMES_ENTIDADE } from "@prumo/shared";
import { Select } from "antd";
import { useState } from "react";
import { HistoricoLista } from "./HistoricoLista.tsx";
import estilos from "./historico.module.css";

/** Configurações › Histórico: tudo o que foi feito, com filtro pelo tipo de registro. */
export function HistoricoAba() {
  const [entidade, setEntidade] = useState<string | undefined>();
  return (
    <section className={estilos.painel}>
      <Select
        allowClear
        className={estilos.filtro}
        placeholder="Todas as alterações"
        value={entidade}
        onChange={setEntidade}
        options={Object.entries(NOMES_ENTIDADE).map(([value, label]) => ({ value, label }))}
      />
      <HistoricoLista key={entidade ?? "todas"} entidade={entidade} />
    </section>
  );
}
