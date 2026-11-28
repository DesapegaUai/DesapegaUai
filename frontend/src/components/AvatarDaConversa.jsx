// Cor das iniciais de quem não tem foto: cada pessoa sempre com a mesma, escolhida pelo número da conta
const CORES = [
  ['#DDF6C9', '#2E6A19'],
  ['#EFE3F8', '#6E3597'],
  ['#E3EAFB', '#3557A7'],
  ['#FBE6DA', '#9A4512'],
  ['#F4EEDC', '#6E5214'],
  ['#DDF1EE', '#1F6A61'],
];

/** Foto (ou iniciais) da outra pessoa da conversa, com o pontinho verde de online. */
export default function AvatarDaConversa({ conversa, grande = false }) {
  const [fundo, cor] = CORES[Math.abs(Number(conversa.outro_usuario?.id) || 0) % CORES.length];
  return (
    <span className={`avatar${grande ? ' g' : ''}`} style={conversa.foto ? undefined : { background: fundo, color: cor }} aria-hidden="true">
      {conversa.foto ? <img src={conversa.foto} alt="" referrerPolicy="no-referrer" /> : conversa.iniciais}
      {conversa.online && <span className="on-dot" />}
    </span>
  );
}
