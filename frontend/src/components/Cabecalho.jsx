import { useCallback, useContext, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import LogoDesapega from './LogoDesapega.jsx'
import { useRolagem } from '../hooks/useRolagem.js'
import useAtalhoAtivo from '../hooks/useAtalhoAtivo.js'
import CaixaNotificacoes from './CaixaNotificacoes.jsx'
import ContextoNotificacoes from './NotificacoesAnunciosContext.js'
import Icone from './Icone.jsx'
import IconeAtalho from './IconeMarketplace.jsx'
import MenuCidade from './MenuCidade.jsx'
import MenuQueDesce from './MenuQueDesce.jsx'
import SeloMensagens from './SeloMensagens.jsx'
import { posicaoDoMenu, useCidade } from '../services/cidade.js'
import { usePerfil } from '../services/perfil.js'
import './Cabecalho.css'
import '../styles/topo-do-site.css'

// No tablet e no celular o cabeçalho fica preso no topo. Depois deste tanto de rolagem (em px)
// ele encolhe: esconde a linha da cidade para sobrar mais tela para o conteúdo.
const ROLAGEM_PARA_ENCOLHER = 220

export default function Cabecalho({ busca, onBusca }) {
  const atalhoAtivo = useAtalhoAtivo()
  const logado = Boolean(useContext(ContextoNotificacoes)?.logado)
  const perfil = usePerfil()
  const fotoDoPerfil = logado ? perfil.foto_url : null
  // Se a página não mandar `busca` e `onBusca`, o campo guarda o texto sozinho.
  const [buscaLocal, setBuscaLocal] = useState('')
  const texto = busca ?? buscaLocal
  const aoDigitar = onBusca ?? setBuscaLocal
  const encolhido = useRolagem(ROLAGEM_PARA_ENCOLHER)
  const navegar = useNavigate()
  const cidade = useCidade()
  const localRef = useRef(null)
  const [menuCidade, setMenuCidade] = useState(null)
  const fecharCidade = useCallback(() => setMenuCidade(null), [])
  // celular e tablet: favoritos, conta, cidade, categorias e Anunciar descem do ☰
  const [topoDoMenu, setTopoDoMenu] = useState(null)
  const burgerRef = useRef(null)
  const fecharMenu = useCallback(() => setTopoDoMenu(null), [])
  function alternarMenu() {
    if (topoDoMenu !== null) { fecharMenu(); return }
    setTopoDoMenu(Math.round(burgerRef.current.closest('header').getBoundingClientRect().bottom))
  }

  // Enter na busca abre a página de resultados
  function buscarAoTeclar(e) {
    if (e.key === 'Enter' && texto.trim()) navegar(`/busca?q=${encodeURIComponent(texto.trim())}`)
  }

  return (
    <>
    <header className={encolhido ? 'cabecalho cabecalho--encolhido' : 'cabecalho'}>
      <div className="cabecalho__barra">
        <Link className="cabecalho__logo" to="/" aria-label="DesapegaUai, página inicial">
          <LogoDesapega decorativo entrada />
        </Link>

        {/* computador: a busca, a cidade e o Buscar numa cápsula só (no celular a cápsula não existe) */}
        <div className="topo-capsula">
        <label className="cabecalho__busca topo-busca">
          <Icone nome="home-busca" tamanho={21} />
          <input
            type="search"
            placeholder="O que você está procurando?"
            aria-label="Buscar anúncios"
            enterKeyHint="search"
            value={texto}
            onChange={(e) => aoDigitar(e.target.value)}
            onKeyDown={buscarAoTeclar}
          />
        </label>

        <button
          className="cabecalho__local topo-cidade"
          type="button"
          ref={localRef}
          aria-haspopup="menu"
          aria-expanded={Boolean(menuCidade)}
          onClick={() => setMenuCidade(menuCidade ? null : posicaoDoMenu(localRef.current))}
        >
          <span className="topo-pino"><Icone nome="home-localizacao" tamanho={20} /></span>
          <span>{cidade}, MG</span>
          <Icone nome="home-seta-baixo" tamanho={18} />
        </button>
        <button type="button" className="topo-buscar" onClick={() => navegar(texto.trim() ? `/busca?q=${encodeURIComponent(texto.trim())}` : '/busca')}>Buscar</button>
        </div>
        {menuCidade && <MenuCidade posicao={menuCidade} ancoraRef={localRef} onFechar={fecharCidade} />}

        <div className="cabecalho__acoes">
          {/* a mesma ordem em todas as telas: Início, avisos, mensagens, favoritos, conta e Anunciar.
              No celular e no tablet ficam Início, avisos, mensagens e o ☰ (o resto está no menu); no computador,
              num dock com o nome embaixo e a bolha verde claro no da página (styles/topo-do-site.css) */}
          <nav className="topo-dock" aria-label="Atalhos" style={{ '--i': atalhoAtivo }} data-atalho={atalhoAtivo}>
          <span className="topo-bolha" aria-hidden="true" />
          <button type="button" className={`cabecalho__icone topo-atalho topo-tem-embaixo${atalhoAtivo === 0 ? ' on' : ''}`} aria-label="Início" title="Início" onClick={() => navegar('/')}>
            <IconeAtalho nome="inicio" tamanho={25} cor="currentColor" />
            <span className="topo-nome" aria-hidden="true">Início</span>
          </button>
          <CaixaNotificacoes />
          <button type="button" className={`cabecalho__icone tem-selo topo-atalho topo-tem-embaixo${atalhoAtivo === 2 ? ' on' : ''}`} aria-label="Mensagens" title="Mensagens" onClick={() => navegar('/conversas')}>
            <IconeAtalho nome="mensagens" tamanho={25} cor="currentColor" />
            <SeloMensagens />
            <span className="topo-nome" aria-hidden="true">Mensagens</span>
          </button>
          <button type="button" className={`cabecalho__icone cabecalho__so-desktop topo-atalho${atalhoAtivo === 3 ? ' on' : ''}`} aria-label="Favoritos" title="Favoritos" onClick={() => navegar('/favoritos')}>
            <IconeAtalho nome="favorito" tamanho={25} cor="currentColor" />
            <span className="topo-nome" aria-hidden="true">Favoritos</span>
          </button>
          <button type="button" className={`cabecalho__icone cabecalho__so-desktop topo-atalho${atalhoAtivo === 4 ? ' on' : ''}`} aria-label="Minha conta" title="Perfil" onClick={() => navegar('/perfil')}>
            {fotoDoPerfil
              ? <span className="topo-foto"><img src={fotoDoPerfil} alt="" referrerPolicy="no-referrer" /></span>
              : <IconeAtalho nome="perfil" tamanho={25} cor="currentColor" />}
            <span className="topo-nome" aria-hidden="true">Perfil</span>
          </button>
          </nav>
          <button type="button" className="botao-anunciar cabecalho__so-desktop topo-anunciar" onClick={() => navegar('/anunciar')}>
            <span className="topo-mais" aria-hidden="true"><IconeAtalho nome="mais" tamanho={20} cor="currentColor" espessura={2.6} /></span>
            Anunciar
          </button>
          <button
            type="button"
            className="cabecalho__icone cabecalho__menu topo-menu"
            ref={burgerRef}
            aria-label={topoDoMenu !== null ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={topoDoMenu !== null}
            aria-controls="menu-que-desce"
            onClick={alternarMenu}
          >
            <IconeAtalho nome={topoDoMenu !== null ? 'fechar' : 'menu'} tamanho={22} cor="currentColor" />
          </button>
        </div>
      </div>
    </header>
    <MenuQueDesce topo={topoDoMenu} onFechar={fecharMenu} botaoRef={burgerRef} />
    </>
  )
}
