// Busca por texto que perdoa erro de digitação, usada onde a pessoa escreve para achar algo numa lista que já
// está no navegador: cidades e bairros (caixa de localização) e conversas (Mensagens). "Texeiras" acha
// "Teixeiras" e "sofa" acha "Sofá". A busca de anúncios é feita no servidor, com a mesma regra.
import { simplificar } from './locais.js'

// Quantas letras o termo tem de diferente do trecho mais parecido do texto (trocar, faltar ou sobrar uma letra
// conta 1). Começar em qualquer ponto do texto não custa nada, então "nova" bate com "Ponte Nova" sem diferença.
export function diferenca(termo, texto) {
  let anterior = new Array(texto.length + 1).fill(0)
  for (let i = 1; i <= termo.length; i++) {
    const linha = [i]
    for (let j = 1; j <= texto.length; j++) {
      linha[j] = Math.min(anterior[j] + 1, linha[j - 1] + 1, anterior[j - 1] + (termo[i - 1] === texto[j - 1] ? 0 : 1))
    }
    anterior = linha
  }
  return Math.min(...anterior)
}

// quantas letras erradas a busca perdoa: nenhuma em termos curtos, 1 de 4 a 7 letras e 2 nos maiores
export const toleranciaDe = (termo) => (termo.length < 4 ? 0 : termo.length >= 8 ? 2 : 1)

/**
 * Filtra a lista pelo que foi escrito. textosDe devolve o texto (ou os textos) de cada item onde procurar.
 * Primeiro vêm os itens que contêm o que foi escrito (sem ligar para acento e maiúscula). Só quando nenhum
 * contém entram os que quase batem, do mais parecido para o menos. Sem nada escrito, devolve a lista inteira.
 */
export function buscarPorNome(lista, escrito, textosDe = (item) => item.nome) {
  const termo = simplificar(escrito)
  if (!termo) return lista
  const textos = (item) => [textosDe(item)].flat().map(simplificar)
  const contem = lista.filter((item) => textos(item).some((t) => t.includes(termo)))
  const tolerancia = toleranciaDe(termo)
  if (contem.length || tolerancia === 0) return contem
  return lista
    .map((item) => ({ item, erro: Math.min(...textos(item).map((t) => diferenca(termo, t))) }))
    .filter(({ erro }) => erro <= tolerancia)
    .sort((a, b) => a.erro - b.erro)
    .map(({ item }) => item)
}
