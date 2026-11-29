import Icone from './IconeMarketplace.jsx';
import { CATEGORIAS } from '../services/categorias.js';
import '../styles/marketplace-selos.css';

/**
 * Anúncio sem foto: o ícone da categoria no balão verde-limão (prévia de 28/11), no lugar do ícone de imagem.
 * Nas miniaturas (comparação, lista de compras) fica só o ícone, sem o balão: o CSS de cada uma cuida disso.
 */
export default function SemFoto({ categoria, tamanho = 44 }) {
  const icone = CATEGORIAS.find((c) => c.slug === categoria)?.icone ?? 'etiqueta';
  return (
    <span className="sem-foto" role="img" aria-label="Anúncio sem foto">
      <span className="sem-foto-balao"><Icone nome={icone} tamanho={tamanho} cor="#16281C" espessura={1.6} /></span>
    </span>
  );
}
