import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import Icone from './IconeMarketplace.jsx';
import SeloMensagens from './SeloMensagens.jsx';
import ContextoNotificacoes from './NotificacoesAnunciosContext.js';
import { emModoApp } from '../services/modoApp.js';
import { carregarPerfil, usePerfil } from '../services/perfil.js';
import './BarraDeBaixo.css';

// A ordem escolhida na prévia de 28/11: Início, Categorias, Anunciar no meio (em destaque, a ação principal de quem
// desapega), Mensagens e Perfil (com a foto da pessoa). Favoritos fica no Perfil e no menu ☰.
const ABAS = [
  { rotulo: 'Início', icone: 'inicio', para: '/' },
  { rotulo: 'Categorias', icone: 'grade', para: '/categoria/casa' },
  { rotulo: 'Anunciar', para: '/anunciar', destaque: true },
  { rotulo: 'Mensagens', icone: 'mensagens', para: '/conversas' },
  { rotulo: 'Perfil', icone: 'perfil', para: '/perfil' },
];

// qual botão fica com a bolha em cada página (-1: nenhum)
function abaDaPagina(caminho) {
  if (caminho === '/') return 0;
  if (/^\/(categoria|busca|anuncios$|mapa|procura-se|comparar)/.test(caminho)) return 1;
  if (caminho === '/anunciar' || /^\/anuncios\/[^/]+\/editar/.test(caminho)) return 2;
  if (caminho === '/conversas') return 3;
  if (/^\/(perfil|meus-anuncios|favoritos)/.test(caminho)) return 4;
  return -1;
}

// sem a barra: a conversa aberta (a caixa de escrever fica embaixo) e a tela de entrar
const semBarra = (caminho) => caminho === '/entrar' || /^\/conversas\/[^/]+/.test(caminho);

const ehCampo = (el) => el instanceof HTMLElement
  && el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]');

/**
 * A barra de baixo do celular (só aparece até 600 px): branca, encaixada na borda de baixo, com a bolha
 * verde-limão que desliza até o botão da página. Fica montada uma vez só (no App), então a bolha anda de um botão
 * para o outro quando a página muda. Some enquanto a pessoa digita, para não subir junto com o teclado.
 * Só existe no app instalado (pedido dela em 28/11): no navegador do celular ficaria estranho embaixo da barra do
 * próprio navegador. Lá, o topo mostra o Início e as Mensagens e o "+ Anunciar" flutuante volta.
 */
export default function BarraDeBaixo() {
  const { pathname } = useLocation();
  const logado = Boolean(useContext(ContextoNotificacoes)?.logado);
  const perfil = usePerfil();
  const [digitando, setDigitando] = useState(false);
  const bolhaRef = useRef(null);
  const anterior = useRef(null);
  const indice = abaDaPagina(pathname);
  const visivel = emModoApp() && !semBarra(pathname);

  // a foto no botão do Perfil
  useEffect(() => {
    if (logado && !perfil.id) carregarPerfil().catch(() => {});
  }, [logado, perfil.id]);

  // o espaço embaixo das páginas (e o "+ Anunciar" flutuante some) só enquanto a barra existe
  useEffect(() => {
    document.documentElement.classList.toggle('com-barra-de-baixo', visivel);
    return () => document.documentElement.classList.remove('com-barra-de-baixo');
  }, [visivel]);

  useEffect(() => {
    const aoEntrar = (e) => { if (ehCampo(e.target)) setDigitando(true); };
    const aoSair = (e) => { if (ehCampo(e.target)) setDigitando(false); };
    document.addEventListener('focusin', aoEntrar);
    document.addEventListener('focusout', aoSair);
    return () => {
      document.removeEventListener('focusin', aoEntrar);
      document.removeEventListener('focusout', aoSair);
    };
  }, []);

  // a bolha estica um pouco no caminho, como uma gota, quando vai de um botão para outro
  useEffect(() => {
    const de = anterior.current;
    anterior.current = indice;
    if (de === null || de === indice || de < 0 || indice < 0 || de === 2 || indice === 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-animacao')) return;
    bolhaRef.current?.animate?.(
      [{ transform: 'scaleX(1)' }, { transform: 'scaleX(1.45)', offset: 0.35 }, { transform: 'scaleX(1)' }],
      { duration: 500, easing: 'ease' },
    );
  }, [indice]);

  if (!visivel) return null;

  return (
    <nav className={`barra-de-baixo${digitando ? ' escondida' : ''}`} aria-label="Navegação principal" style={{ '--i': indice }} data-aba={indice}>
      <span className="bb-brilho" aria-hidden="true" />
      <span className="bb-indicador" aria-hidden="true"><span className="bb-bolha" ref={bolhaRef} /></span>
      {ABAS.map((aba, i) => {
        const ativa = indice === i;
        if (aba.destaque) {
          return (
            <Link key={aba.rotulo} to={aba.para} className={`bb-aba bb-anunciar${ativa ? ' on' : ''}`} aria-current={ativa ? 'page' : undefined}>
              <span className="bb-anunciar-bola"><Icone nome="mais" tamanho={26} cor="currentColor" espessura={2.6} /></span>
              <span className="bb-rotulo">{aba.rotulo}</span>
            </Link>
          );
        }
        const foto = aba.para === '/perfil' && logado ? perfil.foto_url : null;
        return (
          <Link key={aba.rotulo} to={aba.para} className={`bb-aba${ativa ? ' on' : ''}${aba.para === '/conversas' ? ' tem-selo' : ''}`} aria-current={ativa ? 'page' : undefined}>
            {foto
              ? <span className="bb-foto"><img src={foto} alt="" referrerPolicy="no-referrer" /></span>
              : <Icone nome={aba.icone} tamanho={23} cor="currentColor" espessura={1.8} />}
            <span className="bb-rotulo">{aba.rotulo}</span>
            {aba.para === '/conversas' && <SeloMensagens />}
          </Link>
        );
      })}
    </nav>
  );
}
