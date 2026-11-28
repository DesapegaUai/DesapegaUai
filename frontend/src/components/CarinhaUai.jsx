import '../styles/carinha-uai.css';

/**
 * A carinha do "Uai" (a mesma da abertura do app, na mesma posição alinhada pelo peso). Com `viva`, o sorriso
 * abre e fecha, o pingo do i dá pulinhos e os brilhos piscam, como na tela de carregamento. A cor vem do CSS
 * (currentColor).
 */
export function CarinhaUai({ viva = false, className = '' }) {
  return (
    <svg className={`carinha-uai${viva ? ' viva' : ''}${className ? ` ${className}` : ''}`} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <g transform="translate(-59.96 -66.37) scale(0.575)" fill="currentColor" stroke="currentColor" strokeLinejoin="round">
        <path d="M237.75 367.75V529.1a104.1 104.1 0 0 0 208.2 0V367.75" fill="none" strokeWidth="66" strokeLinecap="round" />
        <path strokeWidth="10" fillRule="evenodd" d="M498 544.5a108 116.5 0 1 0 216 0a108 116.5 0 1 0-216 0ZM550.5 544a60.5 65 0 1 0 121 0a60.5 65 0 1 0-121 0Z" />
        <path strokeWidth="10" d="M672 457a24 24 0 0 1 48 0V590Q720.5 604.5 729 609.4L704 636L672 622Z" />
        <ellipse strokeWidth="10" cx="708.5" cy="631.5" rx="32.5" ry="28.5" />
        <path d="M787 459V629" fill="none" strokeWidth="64" strokeLinecap="round" />
        <circle className="cu-pingo" strokeWidth="10" cx="787" cy="376" r="31" />
        <path className="cu-sorriso" d="M326 718C460.3 800.1 594.7 805.9 729 715.5" fill="none" strokeWidth="60.5" strokeLinecap="round" />
        <g className="cu-brilho"><ellipse strokeWidth="10" cx="857.7" cy="312.25" rx="41.9" ry="16.3" transform="rotate(120.8 857.7 312.25)" /></g>
        <g className="cu-brilho cu-b2"><ellipse strokeWidth="10" cx="903.6" cy="365.2" rx="43.9" ry="17.1" transform="rotate(151.7 903.6 365.2)" /></g>
        <g className="cu-brilho cu-b3"><ellipse strokeWidth="10" cx="897" cy="433.35" rx="34.9" ry="14.9" transform="rotate(3.5 897 433.35)" /></g>
      </g>
    </svg>
  );
}

/** Os três brilhos da carinha (as pétalas do "i"): o sinal de mensagem nova. A cor vem do CSS (currentColor). */
export function Brilhos({ className = '' }) {
  return (
    <svg className={`brilhos${className ? ` ${className}` : ''}`} viewBox="790 250 170 220" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <ellipse cx="857.7" cy="312.25" rx="41.9" ry="16.3" transform="rotate(120.8 857.7 312.25)" />
        <ellipse cx="903.6" cy="365.2" rx="43.9" ry="17.1" transform="rotate(151.7 903.6 365.2)" />
        <ellipse cx="897" cy="433.35" rx="34.9" ry="14.9" transform="rotate(3.5 897 433.35)" />
      </g>
    </svg>
  );
}
