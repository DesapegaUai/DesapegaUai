import { useCallback, useContext, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import Icone from './IconeMarketplace.jsx';
import MenuQueDesce from './MenuQueDesce.jsx';
import MenuCidade from './MenuCidade.jsx';
import CaixaNotificacoes from './CaixaNotificacoes.jsx';
import SeloMensagens from './SeloMensagens.jsx';
import ContextoNotificacoes from './NotificacoesAnunciosContext.js';
import useAtalhoAtivo from '../hooks/useAtalhoAtivo.js';
import { posicaoDoMenu } from '../services/cidade.js';
import { nomeDaReferencia, useLocalizacao } from '../services/localizacao.js';
import { usePerfil } from '../services/perfil.js';
import '../styles/topo-do-site.css';

const logoPrincipal = '/img/logo-principal.svg';

/**
 * Cabeçalho do marketplace.
 * Computador: logo · busca · local · favoritos/mensagens/perfil · Anunciar
 * Tablet: igual, com busca menor e local só com ícone
 * Celular e tablet: logo · sininho · mensagens · ☰, com a busca na linha de baixo (o "Anunciar" também vira o botão flutuante)
 *
 * ☰ abre o menu que desce (favoritos, conta, cidade, categorias e Anunciar).
 * O botão de localização abre o menu de localização (GPS, raio, cidade e bairro).
 */
export default function CabecalhoMarketplace() {
  const atalhoAtivo = useAtalhoAtivo();
  const logado = Boolean(useContext(ContextoNotificacoes)?.logado);
  const perfil = usePerfil();
  const fotoDoPerfil = logado ? perfil.foto_url : null;
  const local = useLocalizacao();
  const cidade = `${nomeDaReferencia(local)} · ${local.raioKm} km`;
  const localRef = useRef(null);
  const [menuCidade, setMenuCidade] = useState(null);
  const fecharCidade = useCallback(() => setMenuCidade(null), []);
  const navegar = useNavigate();
  const [termo, setTermo] = useState('');
  const [topoDoMenu, setTopoDoMenu] = useState(null); // onde o cabeçalho termina (null = menu fechado)
  const burgerRef = useRef(null);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const campoRef = useRef(null);
  const fecharMenu = useCallback(() => setTopoDoMenu(null), []);

  function alternarMenu() {
    if (topoDoMenu !== null) { fecharMenu(); return; }
    setTopoDoMenu(Math.round(burgerRef.current.closest('header').getBoundingClientRect().bottom));
  }

  function buscar(evento) {
    evento.preventDefault();
    const q = termo.trim();
    if (q) navegar(`/busca?q=${encodeURIComponent(q)}`);
  }

  function alternarBusca() {
    const abrir = !buscaAberta;
    setBuscaAberta(abrir);
    if (abrir) setTimeout(() => campoRef.current?.focus(), 0);
  }

  return (
    <>
      <header className={`cab${buscaAberta ? ' buscando' : ''}`}>
        <button
          type="button"
          className="cab-burger topo-menu"
          ref={burgerRef}
          aria-label={topoDoMenu !== null ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={topoDoMenu !== null}
          aria-controls="menu-que-desce"
          onClick={alternarMenu}
        >
          <Icone nome={topoDoMenu !== null ? 'fechar' : 'menu'} tamanho={22} cor="currentColor" />
        </button>

        <Link to="/" className="cab-logo-link" aria-label="DesapegaUai — página inicial">
          <img className="cab-logo" src={logoPrincipal} alt="DesapegaUai" width="215" height="46" />
        </Link>

        {/* computador: a busca, a cidade e o Buscar numa cápsula só (no celular a cápsula não existe) */}
        <div className="topo-capsula">
        <form className="busca topo-busca" id="busca-do-topo" role="search" onSubmit={buscar}>
          <Icone nome="busca" tamanho={21} cor="#4CA02B" espessura={1.7} />
          <label htmlFor="busca-cabecalho" className="oculto">Buscar anúncios</label>
          <input
            id="busca-cabecalho"
            ref={campoRef}
            type="search"
            placeholder="O que você está procurando?"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            autoComplete="off"
            enterKeyHint="search"
          />
        </form>

        <button
          type="button"
          className="cab-lupa"
          aria-label={buscaAberta ? 'Fechar busca' : 'Buscar'}
          aria-expanded={buscaAberta}
          onClick={alternarBusca}
        >
          <Icone nome={buscaAberta ? 'fechar' : 'busca'} tamanho={21} cor="#3E8B22" espessura={1.7} />
        </button>

        <button
          type="button"
          className="local topo-cidade"
          aria-label={`Localização: ${cidade}. Trocar`}
          aria-haspopup="menu"
          aria-expanded={Boolean(menuCidade)}
          title={cidade}
          ref={localRef}
          onClick={() => setMenuCidade(menuCidade ? null : posicaoDoMenu(localRef.current))}
        >
          {/* tablet: só o pino; computador: o pino verde-limão, o lugar e a setinha, dentro da cápsula da busca */}
          <span className="topo-pino"><Icone nome="local" tamanho={24} cor="currentColor" espessura={1.7} /></span>
          <span className="topo-cidade-nome" aria-hidden="true">{nomeDaReferencia(local)}</span>
          <Icone nome="seta-baixo" tamanho={16} cor="currentColor" espessura={2} className="topo-cidade-seta" />
        </button>
        <button type="submit" form="busca-do-topo" className="topo-buscar">Buscar</button>
        </div>
        {menuCidade && <MenuCidade posicao={menuCidade} ancoraRef={localRef} onFechar={fecharCidade} />}

        {/* a mesma ordem em todas as telas: Início, avisos, mensagens, favoritos e conta; no computador, num dock
            com o nome embaixo e a bolha verde-limão no da página (styles/topo-do-site.css) */}
        <nav className="cab-icones topo-dock" aria-label="Atalhos" style={{ '--i': atalhoAtivo }} data-atalho={atalhoAtivo}>
          <span className="topo-bolha" aria-hidden="true" />
          <Link className={`cab-icone topo-atalho topo-tem-embaixo${atalhoAtivo === 0 ? ' on' : ''}`} to="/" aria-label="Início" title="Início">
            <Icone nome="inicio" tamanho={25} cor="currentColor" />
            <span className="topo-nome" aria-hidden="true">Início</span>
          </Link>
          <CaixaNotificacoes />
          <Link className={`cab-icone tem-selo topo-atalho topo-tem-embaixo${atalhoAtivo === 2 ? ' on' : ''}`} to="/conversas" aria-label="Mensagens" title="Mensagens">
            <Icone nome="mensagens" tamanho={25} cor="currentColor" />
            <SeloMensagens />
            <span className="topo-nome" aria-hidden="true">Mensagens</span>
          </Link>
          <Link className={`cab-icone topo-atalho${atalhoAtivo === 3 ? ' on' : ''}`} to="/favoritos" aria-label="Favoritos" title="Favoritos">
            <Icone nome="favorito" tamanho={25} cor="currentColor" />
            <span className="topo-nome" aria-hidden="true">Favoritos</span>
          </Link>
          <Link className={`cab-icone topo-atalho${atalhoAtivo === 4 ? ' on' : ''}`} to="/perfil" aria-label="Perfil" title="Perfil">
            {fotoDoPerfil
              ? <span className="topo-foto"><img src={fotoDoPerfil} alt="" referrerPolicy="no-referrer" /></span>
              : <Icone nome="perfil" tamanho={25} cor="currentColor" />}
            <span className="topo-nome" aria-hidden="true">Perfil</span>
          </Link>
        </nav>

        <Link className="btn-anunciar topo-anunciar" to="/anunciar">
          <span className="topo-mais" aria-hidden="true"><Icone nome="mais" tamanho={20} cor="currentColor" espessura={2.6} /></span>
          Anunciar
        </Link>
      </header>

      <MenuQueDesce topo={topoDoMenu} onFechar={fecharMenu} botaoRef={burgerRef} />
    </>
  );
}
