import { useEffect } from 'react'
import { Link } from 'react-router'
import LayoutMarketplace from '../components/LayoutMarketplace.jsx'
import { CarinhaUai } from '../components/CarinhaUai.jsx'
import Icone from '../components/IconeMarketplace.jsx'
import '../styles/marketplace-detalhes.css'

// Endereço que não existe no site: mostra o aviso dentro da moldura normal (cabeçalho e rodapé).
export default function NaoEncontrada() {
  useEffect(() => { document.title = 'DesapegaUai — Página não encontrada' }, [])

  return (
    <LayoutMarketplace comFab={false}>
      <div className="det-vazio nao-encontrada">
        <span className="vazio-balao" aria-hidden="true"><CarinhaUai /></span>
        <h1>Página não encontrada</h1>
        <p>Esse endereço não existe ou mudou de lugar.</p>
        <Link className="botao-escuro nao-encontrada-voltar" to="/">
          Voltar para o início
          <span className="botao-escuro-bola" aria-hidden="true"><Icone nome="seta-direita" tamanho={17} cor="currentColor" espessura={2.4} /></span>
        </Link>
      </div>
    </LayoutMarketplace>
  )
}
