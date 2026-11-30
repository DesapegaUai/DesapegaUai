// Busca de anúncios que perdoa erro de digitação e palavras fora de ordem (pedido de 28/11, junto com a
// cidade "Texeiras" que não achava "Teixeiras"): "geladera" acha "Geladeira" e "sofá cinza" acha
// "Sofá de 3 lugares, cinza". É uma conta nossa, no próprio servidor, sem serviço de fora.
//
// Como funciona:
// 1. Se a frase escrita aparece inteira em algum anúncio ativo, a busca continua igual (a frase exata).
// 2. Se não aparece, a busca passa a exigir cada palavra (em qualquer ordem). Antes disso, a palavra que
//    não existe em nenhum anúncio é trocada pela mais parecida que existe: 1 letra de diferença em palavras
//    de 4 a 7 letras e 2 nas maiores. Palavra curta (até 3 letras) nunca é trocada.
import { db } from '../config/db.js'
import { escaparLike } from '../repositories/localRepository.js'
import { entenderItem, termosDeBusca } from './assistenteDeCompras.js'

const MAXIMO_DE_PALAVRAS = 8
const ANUNCIOS_LIDOS = 5000 // de onde saem as palavras que existem (os mais novos)

const simplificar = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const toleranciaDe = (palavra) => (palavra.length < 4 ? 0 : palavra.length >= 8 ? 2 : 1)

async function apareceEmAlgumAnuncio(texto) {
  const termo = `%${escaparLike(texto)}%`
  const [linhas] = await db.query(
    `SELECT 1 FROM anuncio
      WHERE status IN ('ativo', 'reservado') AND (titulo LIKE ? ESCAPE '!' OR descricao LIKE ? ESCAPE '!')
      LIMIT 1`,
    [termo, termo],
  )
  return linhas.length > 0
}

// as palavras (sem acento, de 3 letras ou mais) dos títulos e das descrições dos anúncios que estão no ar
async function palavrasDosAnuncios() {
  const [linhas] = await db.query(
    `SELECT titulo, descricao FROM anuncio WHERE status IN ('ativo', 'reservado') ORDER BY id DESC LIMIT ${ANUNCIOS_LIDOS}`,
  )
  const palavras = new Set()
  for (const linha of linhas) {
    for (const palavra of simplificar(`${linha.titulo ?? ''} ${linha.descricao ?? ''}`).split(/[^a-z0-9]+/)) {
      if (palavra.length >= 3) palavras.add(palavra)
    }
  }
  return [...palavras]
}

// quantas letras separam as duas palavras (trocar, faltar ou sobrar uma letra conta 1); para de contar no limite
function letrasDeDiferenca(a, b, limite) {
  if (Math.abs(a.length - b.length) > limite) return limite + 1
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const linha = [i]
    let menor = i
    for (let j = 1; j <= b.length; j++) {
      linha[j] = Math.min(anterior[j] + 1, linha[j - 1] + 1, anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (linha[j] < menor) menor = linha[j]
    }
    if (menor > limite) return limite + 1
    anterior = linha
  }
  return anterior[b.length]
}

function maisParecida(palavra, existentes, tolerancia) {
  let melhor = null
  let menor = tolerancia + 1
  for (const existente of existentes) {
    const diferenca = letrasDeDiferenca(palavra, existente, tolerancia)
    // no empate, fica a que começa com a mesma letra (o erro costuma ser no meio da palavra)
    if (diferenca < menor || (diferenca === menor && melhor && existente[0] === palavra[0] && melhor[0] !== palavra[0])) {
      melhor = existente
      menor = diferenca
    }
  }
  return menor <= tolerancia ? melhor : null
}

/**
 * Recebe os filtros da busca e devolve os filtros prontos para o banco:
 * - busca: a frase, quando ela aparece inteira em algum anúncio (ou quando não há texto);
 * - buscaPalavras: cada palavra exigida em qualquer ordem, já corrigida, quando a frase não aparece;
 * - buscaTexto: o texto que valeu (para a comparação da IA);
 * - buscaCorrigida: o texto corrigido, só quando alguma palavra foi trocada (a tela avisa a pessoa).
 */
export async function comBuscaTolerante(filtros) {
  const escrito = String(filtros.busca ?? '').trim()
  if (!escrito) return filtros
  if (await apareceEmAlgumAnuncio(escrito)) return { ...filtros, buscaTexto: escrito }

  const palavras = escrito.split(/\s+/).filter(Boolean).slice(0, MAXIMO_DE_PALAVRAS)
  let existentes = null
  let trocou = false
  const finais = []
  for (const palavra of palavras) {
    const simples = simplificar(palavra).replace(/[^a-z0-9]/g, '')
    const tolerancia = toleranciaDe(simples)
    if (tolerancia === 0 || await apareceEmAlgumAnuncio(palavra)) { finais.push(palavra); continue }
    existentes ??= await palavrasDosAnuncios()
    const parecida = maisParecida(simples, existentes, tolerancia)
    if (parecida) { finais.push(parecida); trocou = true } else finais.push(palavra)
  }
  const texto = finais.join(' ')
  if (!trocou) {
    // Nenhuma palavra foi corrigida e as palavras não aparecem juntas em nenhum anúncio: se a IA de compras
    // reconhece o produto ("ps5", "videogame", "geladeira"), a busca vale pelos termos do tipo ("playstation",
    // "xbox"...), e a tela avisa "Mostrando resultados para videogames" (29/11: "ps5" não achava "PlayStation 5")
    const entendido = entenderItem(escrito)
    if (entendido.tipo && !(await algumAnuncioTemTodas(finais))) {
      return { ...filtros, busca: null, buscaQualquer: termosDeBusca(entendido), buscaTexto: escrito, buscaCorrigida: entendido.tipo.plural }
    }
  }
  return { ...filtros, busca: null, buscaPalavras: finais, buscaTexto: texto, buscaCorrigida: trocou ? texto : null }
}

// as palavras, em qualquer ordem, aparecem juntas em algum anúncio no ar?
async function algumAnuncioTemTodas(palavras) {
  if (!palavras.length) return false
  const condicoes = palavras.map(() => "(titulo LIKE ? ESCAPE '!' OR descricao LIKE ? ESCAPE '!')").join(' AND ')
  const valores = palavras.flatMap((palavra) => [`%${escaparLike(palavra)}%`, `%${escaparLike(palavra)}%`])
  const [linhas] = await db.query(`SELECT 1 FROM anuncio WHERE status IN ('ativo', 'reservado') AND ${condicoes} LIMIT 1`, valores)
  return linhas.length > 0
}
