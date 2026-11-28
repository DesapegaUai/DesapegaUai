import './BrilhoIA.css'

/**
 * O sinal da IA do DesapegaUai (escolhido em 28/11): o balãozinho verde-limão com o pingo do "i" e os três brilhos
 * do Uai. Marca o que a IA fez (comparação, nota, lista de compras, sugestão de preço). Nos blocos maiores, a IA
 * aparece como a carinha Uai no balão (ver .ia-uai e .cad-sugestao-ia).
 */
export default function BrilhoIA({ tamanho = 18 }) {
  const desenho = Math.round(tamanho * 0.86)
  return (
    <span className="brilho-ia" style={{ '--brilho-ia': `${tamanho + 6}px` }} aria-hidden="true">
      <svg width={desenho} height={desenho} viewBox="0 0 24 24" focusable="false">
        <circle cx="8.4" cy="16.6" r="3.3" fill="currentColor" />
        <path d="M10.1 9.6 11.3 4M14.7 10.8l4.9-4.6M15.8 15.6l5.8-.6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </span>
  )
}
