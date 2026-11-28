import { Link } from 'react-router'
import Icone from './Icone.jsx'
import '../styles/secoes.css'
import './Categorias.css'

const categorias = [
  { nome: 'Casa', icone: 'categoria-casa' },
  { nome: 'Eletrônicos', icone: 'categoria-eletronicos' },
  { nome: 'Moda', icone: 'categoria-moda' },
  { nome: 'Veículos', icone: 'categoria-veiculos' },
  { nome: 'Livros', icone: 'categoria-livros' },
  { nome: 'Games', icone: 'categoria-games' },
  { nome: 'Serviços', icone: 'categoria-servicos' },
  { nome: 'Outros', icone: 'categoria-outros' },
]

export default function Categorias() {
  return (
    <section className="secao">
      <div className="secao__topo">
        <h2>Explore por categoria</h2>
        <Link to="/categoria/casa" className="secao__link categorias__ver-todas">
          Ver todas
          <span className="categorias__seta" aria-hidden="true"><Icone nome="home-seta-direita" tamanho={16} /></span>
        </Link>
      </div>

      {/* escolhido na prévia de 28/11: o ícone num quadradinho que fica verde-limão ao passar o mouse */}
      <div className="categorias">
        {categorias.map((c) => (
          <Link key={c.nome} to={`/categoria/${c.icone.replace('categoria-', '')}`} className="categoria">
            <span className="categoria__ic" aria-hidden="true"><Icone nome={`home-${c.icone}`} tamanho={28} /></span>
            <span>{c.nome}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
