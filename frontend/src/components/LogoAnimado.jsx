import { useEffect, useState } from 'react'
import brilho1 from '../assets/logo-animado/brilho-1.svg'
import brilho2 from '../assets/logo-animado/brilho-2.svg'
import brilho3 from '../assets/logo-animado/brilho-3.svg'
import palavra from '../assets/logo-animado/palavra-escura.svg'
import { ALTURA, BRILHOS, CENAS, FIM, LARGURA, R, TOQUES, bolinhaEm, comPulo, corDaBolinha, onda, querMenosMovimento, suave, trecho } from './logoMovimento.js'
import './LogoAnimado.css'

// Logo com a animação do pingo do i, feita a partir da pasta 15-animacao-logo do design.
//
// Como funciona:
// 1. O letreiro "DesapegaUai" aparece subindo, ainda sem o pingo do i.
// 2. Uma bolinha cai e vai pulando de letra em letra.
//    Ela começa preta e fica verde quando chega no "Uai".
// 3. A bolinha pousa em cima do i e vira o pingo, com um balancinho.
// 4. Os 3 risquinhos de brilho aparecem um de cada vez.
//
// A animação toca uma vez quando a tela abre. Depois o logo fica parado.
//
// Todos os números de posição usam a mesma medida do arquivo da designer:
// o logo tem 1221 de largura por 261 de altura.
// Como é SVG, ele aumenta e diminui junto com a tela sem perder a qualidade.

// As contas do movimento ficam em logoMovimento.js, que o logo do topo do site (LogoDesapega.jsx) também usa.

// as imagens dos 3 brilhos, na mesma ordem dos BRILHOS do movimento
const IMAGENS_DOS_BRILHOS = [brilho1, brilho2, brilho3]

// O design tem duas versões da bolinha:
// <LogoAnimado /> usa a versão A, que começa preta e fica verde (é a que está na tela)
// <LogoAnimado bolinha="verde" /> usa a versão B, que é verde o tempo todo
export default function LogoAnimado({ bolinha = 'preta-verde', className = '' }) {
  // Se a pessoa ligou "reduzir movimento", o logo já aparece pronto, sem animação
  const [semAnimacao] = useState(querMenosMovimento)
  // T é o tempo da animação em segundos. Cada vez que ele muda, o desenho é atualizado.
  const [T, setT] = useState(() => (semAnimacao ? FIM : 0))

  useEffect(() => {
    if (semAnimacao) return
    let cancelado = false
    let quadro

    // Espera as imagens do logo carregarem para a animação não começar pela metade.
    // Se demorar mais de 1,5 segundo, começa assim mesmo.
    const camadas = [palavra, ...IMAGENS_DOS_BRILHOS].map((src) => {
      const img = new Image()
      img.src = src
      return img.decode().catch(() => {})
    })
    const limite = new Promise((resolve) => setTimeout(resolve, 1500))

    Promise.race([Promise.all(camadas), limite]).then(() => {
      if (cancelado) return
      // requestAnimationFrame pede para o navegador chamar "passo" antes de desenhar cada quadro
      // da tela (umas 60 vezes por segundo). A cada quadro o tempo T avança.
      const comeco = performance.now()
      const passo = (agora) => {
        const t = (agora - comeco) / 1000
        setT(Math.min(t, FIM))
        if (t < FIM) quadro = requestAnimationFrame(passo)
      }
      quadro = requestAnimationFrame(passo)
    })

    return () => {
      cancelado = true
      cancelAnimationFrame(quadro)
    }
  }, [semAnimacao])

  const entrada = suave(trecho(T, 0, 0.8))
  const bola = bolinhaEm(T)
  const bolaVisivel = trecho(T, CENAS.pulos, CENAS.pulos + 0.15) // a bolinha aparece logo no começo da queda
  const base = bola.y + R // a bolinha achata a partir de baixo, como uma bola de verdade

  return (
    <svg
      className={`logo-animado ${className}`.trim()}
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      role="img"
      aria-label="DesapegaUai"
    >
      {/* Letreiro "DesapegaUai" sem o pingo do i. Ele sobe e aparece no começo. */}
      <image
        href={palavra}
        width={LARGURA}
        height={ALTURA}
        opacity={entrada}
        transform={`translate(0 ${(1 - entrada) * 35})`}
      />

      {/* Ondinhas que aparecem quando a bolinha encosta nas letras */}
      {TOQUES.map((toque, i) => {
        const u = trecho(T, toque.em, toque.em + 0.35)
        if (u <= 0 || u >= 1) return null
        const { rx, ry, cor, espessura } = onda(u)
        return (
          <ellipse
            key={i}
            cx={toque.x}
            cy={toque.y}
            rx={rx}
            ry={ry}
            fill="none"
            stroke={cor}
            strokeWidth={espessura}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}

      {/* A bolinha. No final ela é o pingo do i. */}
      <circle
        cx={bola.x}
        cy={bola.y}
        r={R}
        fill={corDaBolinha(bola.x, bolinha === 'verde')}
        opacity={bolaVisivel}
        transform={`translate(${bola.x} ${base}) scale(${bola.sx} ${bola.sy}) translate(${-bola.x} ${-base})`}
      />

      {/* Os 3 brilhos saem do pingo, um de cada vez.
          Cada um cresce do zero até o tamanho normal, com o efeito de mola. */}
      {BRILHOS.map(({ origem: [ox, oy], em }, i) => {
        const u = trecho(T, em, em + 0.4)
        if (u <= 0) return null
        const escala = Math.max(0, comPulo(u))
        return (
          <image
            key={IMAGENS_DOS_BRILHOS[i]}
            href={IMAGENS_DOS_BRILHOS[i]}
            width={LARGURA}
            height={ALTURA}
            transform={`translate(${ox} ${oy}) scale(${escala}) translate(${-ox} ${-oy})`}
          />
        )
      })}
    </svg>
  )
}
