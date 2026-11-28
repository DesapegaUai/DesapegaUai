import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import Icone from './IconeMarketplace.jsx';
import { CATEGORIAS, caminhoCategoria } from '../services/categorias.js';

/**
 * Abas das 8 categorias e do Procura-se, em etiquetas (a aberta fica verde-limão; estilo em marketplace.css).
 * No celular rolam na horizontal; a aba ativa entra na tela sozinha.
 */
export default function AbasCategorias() {
  const navRef = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    const ativa = navRef.current?.querySelector('.aba.on');
    if (!ativa) return;
    const nav = navRef.current;
    const aba = ativa.getBoundingClientRect();
    const area = nav.getBoundingClientRect();
    if (aba.left < area.left || aba.right > area.right) {
      nav.scrollLeft += aba.left - area.left - 16;
    }
  }, [pathname]);

  return (
    <nav className="abas" aria-label="Categorias" ref={navRef}>
      {CATEGORIAS.map((cat) => (
        <NavLink
          key={cat.slug}
          to={caminhoCategoria(cat.slug)}
          className={({ isActive }) => (isActive ? 'aba on' : 'aba')}
        >
          <span className="aba-ic" aria-hidden="true"><Icone nome={cat.icone} tamanho={18} cor="currentColor" espessura={1.8} /></span>
          <span className="aba-nome">{cat.nome}</span>
        </NavLink>
      ))}
      <NavLink to="/procura-se" className={({ isActive }) => (isActive ? 'aba procura on' : 'aba procura')}>
        <span className="aba-ic" aria-hidden="true"><Icone nome="busca" tamanho={18} cor="currentColor" espessura={1.9} /></span>
        <span className="aba-nome">Procura-se</span>
      </NavLink>
    </nav>
  );
}
