// Nome do aparelho a partir do User-Agent ("Chrome no Windows"), para a lista de aparelhos conectados e o
// aviso de novo acesso. Não guarda o User-Agent inteiro, o IP nem a localização (LGPD): só navegador e sistema.

const NAVEGADORES = [
  ['Edge', /Edg(e|A|iOS)?\//],
  ['Opera', /OPR\/|Opera/],
  ['Samsung Internet', /SamsungBrowser\//],
  ['Firefox', /Firefox\/|FxiOS\//],
  ['Chrome', /Chrome\/|CriOS\//],
  ['Safari', /Version\/[\d.]+.*Safari\//],
]

const SISTEMAS = [
  ['iPhone', /iPhone|iPod/],
  ['iPad', /iPad/],
  ['Android', /Android/],
  ['Windows', /Windows/],
  ['ChromeOS', /CrOS/],
  ['Mac', /Mac OS X|Macintosh/],
  ['Linux', /Linux/],
]

// "Pedir versão para computador" troca o sistema que o navegador anuncia (Android vira Linux, iPad vira Mac):
// para comparar, eles contam como o mesmo aparelho
const FAMILIA_DO_SISTEMA = { Android: 'android-linux', Linux: 'android-linux', iPhone: 'apple', iPad: 'apple', Mac: 'apple' }

function achar(lista, texto) {
  return lista.find(([, regra]) => regra.test(texto))?.[0] ?? null
}

// { navegador, sistema, nome }; o que não reconhece fica null (ferramenta, robô, teste)
export function resumoDoAparelho(userAgent) {
  const texto = typeof userAgent === 'string' ? userAgent.slice(0, 500) : ''
  const navegador = achar(NAVEGADORES, texto)
  const sistema = achar(SISTEMAS, texto)
  // no app instalado do Android o navegador é o WebView do Chrome
  const nome = navegador && sistema ? `${navegador} no ${sistema}` : navegador ?? sistema ?? 'Aparelho desconhecido'
  return { navegador, sistema, nome }
}

// O cookie foi parar em outro aparelho? "Sim" só quando mudam o navegador E o sistema ao mesmo tempo (o cookie
// do Chrome no Android aparecendo num Firefox no Windows). Mudar só um dos dois acontece de verdade ("versão para
// computador" no celular, Samsung Internet que se anuncia como Chrome) e não derruba ninguém. Também não compara
// quando um dos lados não é reconhecido (pedido de ferramenta ou de teste, sem navegador).
// nomeGuardado é o nome do login ("Chrome no Windows").
export function trocouDeAparelho(nomeGuardado, userAgentAgora) {
  const agora = resumoDoAparelho(userAgentAgora)
  const [navegador, sistema] = typeof nomeGuardado === 'string' ? nomeGuardado.split(' no ') : []
  const conhecido = NAVEGADORES.some(([nome]) => nome === navegador) && SISTEMAS.some(([nome]) => nome === sistema)
  if (!agora.navegador || !agora.sistema || !conhecido) return false
  const familia = (nome) => FAMILIA_DO_SISTEMA[nome] ?? nome
  return agora.navegador !== navegador && familia(agora.sistema) !== familia(sistema)
}
