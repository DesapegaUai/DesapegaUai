import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Brilhos } from './CarinhaUai.jsx';
import MenuLateral from './MenuLateral.jsx';
import MenuQueDesce from './MenuQueDesce.jsx';
import Rodape from './RodapeMarketplace.jsx';
import Icone from './IconeMarketplace.jsx';
import LogoDesapega from './LogoDesapega.jsx';
import CaixaNotificacoes from './CaixaNotificacoes.jsx';
import MenuCidade from './MenuCidade.jsx';
import { carregarPerfil, usePerfil } from '../services/perfil.js';
import { posicaoDoMenu } from '../services/cidade.js';
import { nomeDaReferencia, useLocalizacao } from '../services/localizacao.js';
import useSair from '../hooks/useSair.js';
import useAtalhoAtivo from '../hooks/useAtalhoAtivo.js';
import SeloMensagens from './SeloMensagens.jsx';
import '../styles/marketplace-perfil.css';
import '../styles/topo-do-site.css';

// o menu da conta (a foto no topo do computador); o da página aberta fica verde claro, como no ☰ do celular
const ATALHOS_DA_CONTA = [
  { para: '/', icone: 'inicio', titulo: 'Início', texto: 'Voltar para a página inicial', ativo: (p) => p === '/' },
  { para: '/perfil', icone: 'perfil', titulo: 'Meu perfil', texto: 'Suas informações e avaliações', ativo: (p) => p.startsWith('/perfil') },
  { para: '/meus-anuncios', icone: 'etiqueta', titulo: 'Meus anúncios', texto: 'Gerencie suas publicações', ativo: (p) => p.startsWith('/meus-anuncios') },
  { para: '/ajuda/perguntas-frequentes', icone: 'ajuda', titulo: 'Ajuda e suporte', texto: 'Dúvidas frequentes', ativo: (p) => p.startsWith('/ajuda') },
];

/**
 * Moldura das telas da conta (Perfil, Meus anúncios, Cadastrar anúncio e Editar perfil):
 * topo · menu lateral · conteúdo · rodapé (a barra de baixo do celular fica no App).
 */
export default function LayoutPainel({ classeMain = '', foto = null, children }) {
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const perfil = usePerfil();
  const atalhoAtivo = useAtalhoAtivo();
  // a cidade da busca, na cápsula do topo (igual à das outras páginas)
  const local = useLocalizacao();
  const cidade = `${nomeDaReferencia(local)} · ${local.raioKm} km`;
  const localRef = useRef(null);
  const [menuCidade, setMenuCidade] = useState(null);
  const fecharCidade = useCallback(() => setMenuCidade(null), []);
  const sair = useSair();
  const [menuAberto, setMenuAberto] = useState(false);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [termo, setTermo] = useState('');
  const [menuPerfilAberto, setMenuPerfilAberto] = useState(false);
  const buscaRef = useRef(null);
  const menuPerfilRef = useRef(null);
  const fecharMenu = useCallback(() => setMenuAberto(false), []);
  // celular e tablet: o menu desce abaixo do cabeçalho; entre 901 e 1024 px, a gaveta lateral
  const [topoDoMenu, setTopoDoMenu] = useState(null);
  const burgerRef = useRef(null);
  const fecharMenuQueDesce = useCallback(() => setTopoDoMenu(null), []);
  function alternarMenu() {
    if (topoDoMenu !== null) { fecharMenuQueDesce(); return; }
    if (window.matchMedia('(max-width: 900px)').matches) {
      setTopoDoMenu(Math.round(burgerRef.current.closest('header').getBoundingClientRect().bottom));
    } else setMenuAberto(true);
  }
  const fotoPerfil = foto ?? perfil.foto_url;

  // abriu direto em Meus anúncios ou no cadastro: o perfil ainda não veio e o avatar do topo ficava vazio
  useEffect(() => {
    if (!perfil.id) carregarPerfil().catch(() => {});
  }, [perfil.id]);

  useEffect(() => {
    if (!menuPerfilAberto) return undefined;
    const aoClicarFora = (evento) => {
      if (!menuPerfilRef.current?.contains(evento.target)) setMenuPerfilAberto(false);
    };
    const aoTeclar = (evento) => {
      if (evento.key === 'Escape') setMenuPerfilAberto(false);
    };
    document.addEventListener('pointerdown', aoClicarFora);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('pointerdown', aoClicarFora);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [menuPerfilAberto]);


  function buscar(e) {
    e.preventDefault();
    const q = termo.trim();
    if (q) navegar(`/busca?q=${encodeURIComponent(q)}`);
  }

  function alternarBusca() {
    const abrir = !buscaAberta;
    setBuscaAberta(abrir);
    if (abrir) setTimeout(() => buscaRef.current?.focus(), 0);
  }

  return (
    <div className="painel">
      <header className={`painel-topo${buscaAberta ? ' buscando' : ''}`}>
        <button
          type="button"
          className="burger topo-menu"
          ref={burgerRef}
          aria-label={topoDoMenu !== null ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuAberto || topoDoMenu !== null}
          onClick={alternarMenu}
        >
          <Icone nome={topoDoMenu !== null ? 'fechar' : 'menu'} tamanho={22} cor="currentColor" espessura={1.9} />
        </button>
        <Link to="/" className="brand" aria-label="DesapegaUai — página inicial">
          <LogoDesapega entrada />
        </Link>
        <button
          type="button"
          className="lupa"
          aria-label={buscaAberta ? 'Fechar busca' : 'Buscar'}
          aria-expanded={buscaAberta}
          onClick={alternarBusca}
        >
          <Icone nome={buscaAberta ? 'fechar' : 'busca'} tamanho={22} cor="#3E8B22" espessura={1.7} />
        </button>
        {/* computador: a busca, a cidade e o Buscar numa cápsula só (no celular a cápsula não existe) */}
        <div className="topo-capsula">
        <form className="search topo-busca" id="busca-do-painel" role="search" onSubmit={buscar}>
          <Icone nome="busca" tamanho={20} cor="#8C918B" espessura={1.7} />
          <label htmlFor="busca-painel" className="oculto">Buscar</label>
          <input
            id="busca-painel"
            ref={buscaRef}
            type="search"
            placeholder="O que você está procurando?"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            autoComplete="off"
          />
        </form>
        <button
          type="button"
          className="topo-cidade"
          aria-label={`Localização: ${cidade}. Trocar`}
          aria-haspopup="menu"
          aria-expanded={Boolean(menuCidade)}
          title={cidade}
          ref={localRef}
          onClick={() => setMenuCidade(menuCidade ? null : posicaoDoMenu(localRef.current))}
        >
          <span className="topo-pino"><Icone nome="local" tamanho={24} cor="currentColor" espessura={1.7} /></span>
          <span className="topo-cidade-nome" aria-hidden="true">{nomeDaReferencia(local)}</span>
          <Icone nome="seta-baixo" tamanho={16} cor="currentColor" espessura={2} className="topo-cidade-seta" />
        </button>
        <button type="submit" form="busca-do-painel" className="topo-buscar">Buscar</button>
        </div>
        {menuCidade && <MenuCidade posicao={menuCidade} ancoraRef={localRef} onFechar={fecharCidade} />}
        {/* a mesma ordem em todas as telas: Início, avisos, mensagens, favoritos, conta e Anunciar; no computador,
            num dock com o nome embaixo e a bolha verde claro no da página (styles/topo-do-site.css) */}
        <div className="tacts">
          <nav className="topo-dock" aria-label="Atalhos" style={{ '--i': atalhoAtivo }} data-atalho={atalhoAtivo}>
          <span className="topo-bolha" aria-hidden="true" />
          <Link className={`ic-topo topo-atalho topo-tem-embaixo${atalhoAtivo === 0 ? ' on' : ''}`} to="/" aria-label="Início" title="Início">
            <Icone nome="inicio" tamanho={24} cor="currentColor" espessura={1.7} />
            <span className="topo-nome" aria-hidden="true">Início</span>
          </Link>
          <CaixaNotificacoes />
          <Link className={`ic-topo tem-selo topo-atalho topo-tem-embaixo${atalhoAtivo === 2 ? ' on' : ''}`} to="/conversas" aria-label="Mensagens" title="Mensagens">
            <Icone nome="mensagens" tamanho={24} cor="currentColor" espessura={1.7} />
            <SeloMensagens />
            <span className="topo-nome" aria-hidden="true">Mensagens</span>
          </Link>
          <Link className={`ic-topo topo-atalho${atalhoAtivo === 3 ? ' on' : ''}`} to="/favoritos" aria-label="Favoritos" title="Favoritos">
            <Icone nome="favorito" tamanho={24} cor="currentColor" espessura={1.7} />
            <span className="topo-nome" aria-hidden="true">Favoritos</span>
          </Link>
          <div className="me-wrap" ref={menuPerfilRef}>
            <button
              type="button"
              className={`me topo-atalho${atalhoAtivo === 4 ? ' on' : ''}`}
              aria-label="Abrir menu do perfil"
              aria-expanded={menuPerfilAberto}
              aria-controls="menu-perfil-cabecalho"
              title="Perfil"
              onClick={() => setMenuPerfilAberto((aberto) => !aberto)}
            >
              <span className="ph">{fotoPerfil ? <img src={fotoPerfil} alt="" /> : perfil.iniciais}</span>
              <span className="topo-nome" aria-hidden="true">Perfil</span>
              <Icone nome="seta-baixo" tamanho={18} cor="#6B726C" espessura={1.7} />
            </button>
            {menuPerfilAberto && (
              // no visual novo (prévia de 29/11, opção A): o crachá verde claro com a foto no balão e os brilhos
              // do "Uai", igual ao ☰ do celular; as cores dos ícones vêm do CSS (currentColor)
              <div className="me-menu" id="menu-perfil-cabecalho" aria-label="Menu do perfil">
                <div className="me-menu-conta">
                  <Brilhos className="me-menu-brilho" />
                  <span className="me-menu-avatar">
                    {fotoPerfil ? <img src={fotoPerfil} alt="" /> : perfil.iniciais}
                  </span>
                  <span className="me-menu-identidade">
                    <strong>{perfil.nome}</strong>
                    <span>{perfil.email}</span>
                  </span>
                </div>
                <p className="me-menu-titulo">Minha conta</p>
                <nav className="me-menu-links" aria-label="Atalhos da conta">
                  {ATALHOS_DA_CONTA.map((atalho) => (
                    <Link
                      key={atalho.para}
                      className="me-menu-item"
                      to={atalho.para}
                      aria-current={atalho.ativo(pathname) ? 'page' : undefined}
                      onClick={() => setMenuPerfilAberto(false)}
                    >
                      <span className="me-menu-item-icone"><Icone nome={atalho.icone} tamanho={20} cor="currentColor" espessura={1.8} /></span>
                      <span><strong>{atalho.titulo}</strong><small>{atalho.texto}</small></span>
                      <span className="me-menu-seta" aria-hidden="true"><Icone nome="seta-direita" tamanho={16} cor="currentColor" espessura={2.2} /></span>
                    </Link>
                  ))}
                </nav>
                <div className="me-menu-div" role="separator" />
                <button
                  type="button"
                  className="me-menu-sair"
                  onClick={() => {
                    setMenuPerfilAberto(false);
                    sair();
                  }}
                >
                  <span className="me-menu-item-icone"><Icone nome="sair" tamanho={19} cor="currentColor" espessura={1.8} /></span>
                  <span><strong>Sair da conta</strong><small>Encerrar sua sessão</small></span>
                </button>
              </div>
            )}
          </div>
          </nav>
          <Link className="pub topo-anunciar" to="/anunciar" aria-label="Anunciar">
            <span className="topo-mais" aria-hidden="true"><Icone nome="mais" tamanho={20} cor="currentColor" espessura={2.6} /></span>
            <span className="rot">Anunciar</span>
          </Link>
        </div>
      </header>

      <MenuLateral
        modo="gaveta"
        aberto={menuAberto}
        onFechar={fecharMenu}
        onSair={sair}
      />
      <MenuQueDesce topo={topoDoMenu} onFechar={fecharMenuQueDesce} botaoRef={burgerRef} />

      <div className="painel-corpo">
        <MenuLateral
          modo="fixo"
          onSair={sair}
        />
        <main className={`painel-main ${classeMain}`.trim()}>{children}</main>
      </div>

      <Rodape />
      {/* a barra de baixo do celular fica no App (components/BarraDeBaixo.jsx), igual em todas as páginas */}
    </div>
  );
}
