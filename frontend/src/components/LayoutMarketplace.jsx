import { Link } from 'react-router';
import Cabecalho from './CabecalhoMarketplace.jsx';
import AbasCategorias from './AbasCategorias.jsx';
import Rodape from './RodapeMarketplace.jsx';
import Icone from './IconeMarketplace.jsx';
import '../styles/marketplace.css';

/**
 * Moldura das telas do marketplace: cabeçalho · [abas] · conteúdo · rodapé · [botão flutuante].
 * O "+ Anunciar" flutuante (comFab) fica só onde faz sentido anunciar: busca, categorias e todos os anúncios.
 */
export default function LayoutMarketplace({ comAbas = true, comFab = true, classeConteudo = '', children }) {
  return (
    <div className="shell">
      <Cabecalho />
      {comAbas && <AbasCategorias />}
      <main className={`conteudo ${classeConteudo}`.trim()}>{children}</main>
      <Rodape />
      {comFab && (
        <Link className="fab" to="/anunciar">
          <span className="fab-mais" aria-hidden="true"><Icone nome="mais" tamanho={18} cor="#16281C" espessura={2.6} /></span>
          Anunciar
        </Link>
      )}
    </div>
  );
}
