import {
  AREAS,
  type Area,
  GRUPOS_DE_AREAS,
  NOMES_AREA,
  PERMISSOES_AREA,
  type Permissoes,
} from "@prumo/shared";
import { Checkbox } from "antd";
import estilos from "./usuarios.module.css";

/** Cada caixinha é uma área num nível: "lancamentos.ver", "lancamentos.editar"... */
const itensDa = (area: Area) =>
  PERMISSOES_AREA[area].editar ? (["ver", "editar"] as const) : (["ver"] as const);
const TOTAL = AREAS.reduce((s, a) => s + itensDa(a).length, 0);

const marcados = (p: Permissoes, area: Area) =>
  p[area] === "editar" ? itensDa(area).length : p[area] === "ver" ? 1 : 0;

/**
 * As permissões do grupo em caixinhas de marcar, uma área por cartão (como no LookOS e no
 * Arena Fácil). Editar inclui ver: marcar editar marca ver; desmarcar ver tira editar.
 */
export function CampoPermissoes(props: {
  value?: Permissoes;
  onChange?: (valor: Permissoes) => void;
  disabled?: boolean;
}) {
  const valor = props.value ?? {};
  const total = AREAS.reduce((s, a) => s + marcados(valor, a), 0);
  const mudar = (area: Area, nivel: "ver" | "editar" | null) => {
    const novo = { ...valor };
    if (nivel) novo[area] = nivel;
    else delete novo[area];
    props.onChange?.(novo);
  };
  const todas = (marcar: boolean) =>
    props.onChange?.(marcar ? Object.fromEntries(AREAS.map((a) => [a, itensDa(a).at(-1)])) : {});

  return (
    <div className={estilos.permissoes}>
      <div className={estilos.contagem}>
        <span>
          {total} de {TOTAL} permissões marcadas
        </span>
        <Checkbox
          disabled={props.disabled}
          checked={total === TOTAL}
          indeterminate={total > 0 && total < TOTAL}
          onChange={(e) => todas(e.target.checked)}
        >
          Marcar todas
        </Checkbox>
      </div>
      {GRUPOS_DE_AREAS.map((grupo) => (
        <section key={grupo.nome} className={estilos.grupoAreas}>
          <h3>{grupo.nome}</h3>
          <div className={estilos.cartoesPermissao}>
            {grupo.areas.map((area) => {
              const itens = itensDa(area);
              const feitos = marcados(valor, area);
              return (
                <fieldset key={area} className={feitos ? estilos.comPermissao : undefined}>
                  <legend>
                    <Checkbox
                      disabled={props.disabled}
                      checked={feitos === itens.length}
                      indeterminate={feitos > 0 && feitos < itens.length}
                      onChange={(e) =>
                        mudar(area, e.target.checked ? (itens.at(-1) ?? "ver") : null)
                      }
                    >
                      <strong>{NOMES_AREA[area].nome}</strong>
                    </Checkbox>
                    <small>
                      {feitos}/{itens.length}
                    </small>
                  </legend>
                  <Checkbox
                    disabled={props.disabled}
                    checked={feitos >= 1}
                    onChange={(e) => mudar(area, e.target.checked ? "ver" : null)}
                  >
                    {PERMISSOES_AREA[area].ver}
                  </Checkbox>
                  {PERMISSOES_AREA[area].editar && (
                    <Checkbox
                      disabled={props.disabled}
                      checked={valor[area] === "editar"}
                      onChange={(e) => mudar(area, e.target.checked ? "editar" : "ver")}
                    >
                      {PERMISSOES_AREA[area].editar}
                    </Checkbox>
                  )}
                </fieldset>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
