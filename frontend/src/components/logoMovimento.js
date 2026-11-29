// O movimento do pingo do "i", usado pelos dois logos animados:
// - LogoAnimado.jsx, o da tela de entrar, que toca uma vez;
// - LogoDesapega.jsx, o do topo do site (escolhido na prévia de 28/11, opção B): toca uma vez na primeira página
//   da visita e depois dá um pulinho no "i" de tempos em tempos.
//
// Todos os números de posição usam a mesma medida do arquivo da designer: o logo tem 1221 de largura por 261
// de altura. (O desenho do LogoDesapega tem 4 vezes essa medida, e por isso multiplica tudo por 4.)

export const LARGURA = 1221
export const ALTURA = 261

// Em que segundo começa cada parte da animação
export const CENAS = { pulos: 0.9, pingo: 3.7, brilhos: 4.7 }
export const POUSO = CENAS.pingo + 0.55 // momento em que a bolinha encosta no i
export const FIM = CENAS.brilhos + 0.24 + 0.4 // quando o último brilho termina, a animação acaba

export const R = 13.5 // tamanho (raio) da bolinha
export const PINGO = { x: 1136, y: 55 } // lugar final da bolinha, em cima do i
const INICIO = { x: -120, y: -420 } // de onde ela cai, um pouco acima do logo

// Os pontos onde a bolinha encosta, na ordem: D, s, p, g, U, a.
// x é a posição na horizontal e top é a altura do topo de cada letra.
const PULOS = [
  { x: 65, top: 41 },
  { x: 282, top: 80 },
  { x: 495, top: 80 },
  { x: 700, top: 80 },
  { x: 893, top: 40 },
  { x: 1050, top: 78 },
]

// Os 3 brilhos: cada um cresce a partir do ponto "origem" (o lado que fica perto do pingo).
// O "em" é o segundo em que ele começa a aparecer.
export const BRILHOS = [
  { origem: [1158, 42], em: CENAS.brilhos },
  { origem: [1172, 50], em: CENAS.brilhos + 0.12 },
  { origem: [1173, 75], em: CENAS.brilhos + 0.24 },
]

// As cores ficam em RGB porque a bolinha vai misturando uma na outra aos poucos
export const COR_ESCURA = [27, 29, 24] // #1B1D18, o "Desapega" do logo da tela de entrar
const COR_LIMA = [130, 192, 58] // #82C03A, a mesma cor do "Uai"

// Não deixa o valor passar do mínimo nem do máximo
export const limitar = (v, min, max) => Math.max(min, Math.min(max, v))

// Diz quanto de uma parte da animação já passou: 0 é o começo e 1 é o fim
export const trecho = (T, a, b) => limitar((T - a) / (b - a), 0, 1)

// Curvas de movimento. Elas deixam o movimento mais natural do que andar sempre na mesma velocidade.
// suave: começa rápido e vai freando (no design se chama easeOutCubic)
export const suave = (t) => 1 - Math.pow(1 - t, 3)
// comPulo: passa um pouquinho do tamanho final e volta, como uma mola (easeOutBack)
export const comPulo = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2)

// Monta o caminho da bolinha: primeiro uma queda,
// depois um arco de uma letra até a outra, como uma bola quicando.
const TRAJETO = (() => {
  const pontos = [INICIO, ...PULOS.map((p) => ({ x: p.x, y: p.top - R })), PINGO]
  const primeiro = 0.5
  const pulo = (CENAS.pingo - CENAS.pulos - primeiro) / (PULOS.length - 1) // cada pulo dura 0,46 segundo
  const partes = []
  let t = CENAS.pulos
  for (let i = 0; i < pontos.length - 1; i++) {
    const ultimo = i === pontos.length - 2
    const dur = i === 0 ? primeiro : ultimo ? POUSO - t : pulo
    const a = pontos[i]
    const b = pontos[i + 1]
    const pico = Math.min(a.y, b.y) - (ultimo ? 150 : 110)
    partes.push({ a, b, pico, inicio: t, fim: t + dur, queda: i === 0 })
    t += dur
  }
  return partes
})()

// Cada vez que a bolinha encosta numa letra aparece uma ondinha verde.
// Aqui ficam o momento e o lugar de cada toque, incluindo o pouso no i.
export const TOQUES = [
  ...TRAJETO.slice(0, -1).map((p) => ({ em: p.fim, x: p.b.x, y: p.b.y + R })),
  { em: POUSO, x: PINGO.x, y: PINGO.y + R },
]

// Calcula onde a bolinha está no segundo T e o quanto ela está esticada ou achatada.
// sx é a largura e sy é a altura (1 é o tamanho normal).
export function bolinhaEm(T) {
  for (const p of TRAJETO) {
    if (T > p.fim) continue
    const u = trecho(T, p.inicio, p.fim)
    const x = p.a.x + (p.b.x - p.a.x) * u
    let y
    if (p.queda) {
      y = p.a.y + (p.b.y - p.a.y) * u * u
    } else {
      const altura = Math.min(p.a.y, p.b.y) - p.pico
      y = (1 - u) * p.a.y + u * p.b.y - 4 * altura * u * (1 - u)
    }
    // No ar a bolinha estica um pouco. Quando encosta na letra, ela achata.
    const ar = limitar(Math.min(u, 1 - u) / 0.18, 0, 1)
    const contato = 1 - ar
    if (contato > 0.7) {
      const c = (contato - 0.7) / 0.3
      return { x, y, sx: 1 + 0.28 * c, sy: 1 - 0.28 * c }
    }
    return { x, y, sx: 1 - 0.08 * ar, sy: 1 + 0.12 * ar }
  }
  // Depois de pousar no i, ela balança um pouco e para
  const u = trecho(T, POUSO, POUSO + 0.45)
  const balanco = Math.sin(u * Math.PI * 2.5) * (1 - u)
  return { ...PINGO, sx: 1 + 0.3 * balanco, sy: 1 - 0.3 * balanco }
}

// O pulinho no "i" (logo do topo, depois da entrada): o pingo sobe, cai, achata e balança.
export const PULINHO = 1.1 // segundos
export function pingoPulando(t) {
  const u = t / PULINHO
  if (u < 0.6) {
    const v = u / 0.6
    const y = PINGO.y - 70 * 4 * v * (1 - v)
    const ar = limitar(Math.min(v, 1 - v) / 0.2, 0, 1)
    return { x: PINGO.x, y, sx: 1 - 0.08 * ar, sy: 1 + 0.14 * ar }
  }
  const w = (u - 0.6) / 0.4
  const balanco = Math.sin(w * Math.PI * 2.5) * (1 - w)
  return { ...PINGO, sx: 1 + 0.3 * balanco, sy: 1 - 0.3 * balanco }
}
// A ondinha verde do pulinho aparece quando o pingo cai de volta no "i"
export const ondaDoPulinho = (t) => trecho(t, PULINHO * 0.6, PULINHO * 0.6 + 0.35)

// A cor muda do tom escuro do "Desapega" para verde enquanto a bolinha passa do "g" para o "U"
export function corDaBolinha(x, sempreVerde, escura = COR_ESCURA) {
  const mistura = sempreVerde ? 1 : limitar((x - 850) / 43, 0, 1)
  const [r, g, b] = escura.map((c, i) => Math.round(c + (COR_LIMA[i] - c) * mistura))
  return `rgb(${r}, ${g}, ${b})`
}

// O tamanho e a cor da ondinha que aparece quando a bolinha encosta (u vai de 0 a 1)
export function onda(u) {
  const raio = R + 6 + 30 * suave(u)
  return { rx: raio, ry: raio * 0.35, cor: `rgba(130, 192, 58, ${0.8 * (1 - u)})`, espessura: 2 * (1 - u) }
}

// Algumas pessoas ligam a opção "reduzir movimento" no celular ou no computador
// porque animação dá enjoo ou tontura nelas. Aqui a gente confere essa opção.
export function querMenosMovimento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
