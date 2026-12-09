interface Props {
  tamanho?: number;
}

/** Símbolo do Prumo: o fio de prumo, ferramenta que mostra se algo está no eixo. */
export function Marca({ tamanho = 32 }: Props) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1f5c4d" />
      <path d="M16 5v10" stroke="#f3efe4" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M16 14c-3.2 0-5 2.6-5 5.2C11 23 16 27 16 27s5-4 5-7.8c0-2.6-1.8-5.2-5-5.2z"
        fill="#d9a441"
      />
    </svg>
  );
}
