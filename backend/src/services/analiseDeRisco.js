// Análise de risco do anúncio (módulo fraud), sem IA de terceiros e sem serviço pago. Ao publicar, confere:
//   - excesso: muitos anúncios em pouco tempo (10 por hora, 30 por dia) → 429, e fica registrado (ocorrencia_suspeita,
//     que a equipe vê em npm run bloqueios). Junto vale o limite de publicações por IP (limitePublicar);
//   - duplicado: a mesma pessoa já tem um anúncio igual no ar (mesmo título e categoria) → 409;
//   - foto repetida no mesmo anúncio → 400;
//   - sinais de risco que não barram, mas pedem a verificação de posse:
//       foto_repetida       a foto é igual (ou quase) à de um anúncio de outra pessoa (foto copiada);
//       preco_muito_baixo   o preço está abaixo de 30% do preço do meio dos anúncios parecidos da região.
// Com sinal de risco, o anúncio fica 'verificacao' (fora do ar) e quem anuncia recebe um código: fotografa o
// produto ao lado de um papel com o código e envia. A foto fica guardada como evidência para a equipe; o anúncio
// vai ao ar. Isso não prova propriedade, mas dificulta usar foto copiada de outro anúncio.
// As contas de exemplo do seed ficam fora (não entram no site publicado e os testes publicam o tempo todo).
import { randomInt } from 'node:crypto'
import sharp from 'sharp'
import { db } from '../config/db.js'
import * as usuarioModel from '../models/usuarioModel.js'
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'
import { normalizarTexto } from './moderacaoDeTexto.js'
import { sugerirPreco } from './sugestaoDePrecoService.js'

export const LIMITES = { porHora: 10, porDia: 30 }
export const DIAS_PARA_VERIFICAR = 7
const PARECIDA = 6 // até 6 dos 64 bits diferentes: a mesma foto, mesmo recortada, comprimida ou com outro tamanho
// no mesmo anúncio, só a foto repetida de verdade (frente e verso do mesmo produto, parecidos, continuam valendo)
const IGUAL_NO_MESMO_ANUNCIO = 3
const PRECO_MUITO_BAIXO = 0.3
const MINIMO_PARA_COMPARAR_PRECO = 4

export const DESCRICAO_DOS_SINAIS = {
  foto_repetida: 'uma das fotos é igual à de um anúncio de outra pessoa',
  preco_muito_baixo: 'o preço está muito abaixo do de anúncios parecidos',
}

// ---------------------------------------------------------------- impressão digital da foto (dHash)

// 64 bits: a foto em cinza, 9 x 8, cada bit diz se o ponto é mais claro que o vizinho. Fotos iguais (ou a mesma
// com outro tamanho e compressão) dão quase o mesmo número. Foto lisa (quase uma cor só) não tem impressão:
// todas as lisas dariam iguais.
export async function impressaoDaFoto(buffer) {
  const base = () => sharp(buffer, { limitInputPixels: 40_000_000 }).rotate().greyscale()
  const amostra = await base().resize(32, 32, { fit: 'fill' }).raw().toBuffer()
  const media = amostra.reduce((soma, valor) => soma + valor, 0) / amostra.length
  const desvio = Math.sqrt(amostra.reduce((soma, valor) => soma + (valor - media) ** 2, 0) / amostra.length)
  if (desvio < 6) return null
  const pontos = await base().resize(9, 8, { fit: 'fill' }).raw().toBuffer()
  let bits = 0n
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) bits = (bits << 1n) | (pontos[y * 9 + x] > pontos[y * 9 + x + 1] ? 1n : 0n)
  }
  return bits.toString(16).padStart(16, '0')
}

export function distancia(a, b) {
  let diferenca = BigInt(`0x${a}`) ^ BigInt(`0x${b}`)
  let total = 0
  while (diferenca) { total += Number(diferenca & 1n); diferenca >>= 1n }
  return total
}

// duas fotos iguais no mesmo envio
export function exigirFotosDiferentes(impressoes) {
  const validas = impressoes.filter(Boolean)
  for (let i = 0; i < validas.length; i++) {
    for (let j = i + 1; j < validas.length; j++) {
      if (distancia(validas[i], validas[j]) <= IGUAL_NO_MESMO_ANUNCIO) {
        const erro = erroHttp(400, 'Duas fotos são iguais. Envie fotos diferentes do produto (frente, verso, detalhes).')
        erro.codigo = 'FOTO_REPETIDA'
        erro.campos = ['fotos']
        throw erro
      }
    }
  }
}

// ---------------------------------------------------------------- antes de publicar

const tituloComparavel = (titulo) => normalizarTexto(titulo).replace(/[^a-z0-9]+/g, ' ').trim()

// excesso e duplicado barram; vale para publicar e para publicar um rascunho
export async function exigirPublicacaoPermitida(usuarioId, dados, { anuncioId = null } = {}) {
  if (await usuarioModel.ehContaDeTeste(usuarioId)) return
  const [[{ hora, dia }]] = await db.query(
    `SELECT SUM(data_publicacao > NOW() - INTERVAL 1 HOUR) AS hora, SUM(data_publicacao > NOW() - INTERVAL 1 DAY) AS dia
       FROM anuncio WHERE usuario_id = ? AND status <> 'rascunho'`,
    [usuarioId],
  )
  if (Number(hora) >= LIMITES.porHora || Number(dia) >= LIMITES.porDia) {
    await db.query("INSERT INTO ocorrencia_suspeita (usuario_id, tipo) VALUES (?, 'excesso')", [usuarioId])
    registrar('risco.excesso_de_anuncios', { usuario_id: usuarioId, hora: Number(hora), dia: Number(dia) })
    const erro = erroHttp(429, `Você já publicou muitos anúncios em pouco tempo (até ${LIMITES.porHora} por hora e ${LIMITES.porDia} por dia). Espere um pouco para publicar de novo.`)
    erro.codigo = 'MUITOS_ANUNCIOS'
    throw erro
  }
  const [mesmos] = await db.query(
    `SELECT id, titulo FROM anuncio
      WHERE usuario_id = ? AND categoria_id = ? AND status IN ('ativo', 'reservado', 'em_analise', 'verificacao') AND id <> ?`,
    [usuarioId, dados.categoria_id, anuncioId ?? 0],
  )
  const igual = mesmos.find((a) => tituloComparavel(a.titulo) === tituloComparavel(dados.titulo))
  if (igual) {
    const erro = erroHttp(409, `Você já tem um anúncio igual no ar: "${igual.titulo}". Edite o que já existe em vez de publicar de novo.`)
    erro.codigo = 'ANUNCIO_DUPLICADO'
    erro.anuncio_id = igual.id
    throw erro
  }
}

// sinais de risco (não barram): devolve a lista, vazia quando está tudo certo
// compararPreco: false quando só entram fotos novas num anúncio que já está no ar
export async function sinaisDeRisco(usuarioId, dados, impressoes, { anuncioId = null, compararPreco = true } = {}) {
  if (await usuarioModel.ehContaDeTeste(usuarioId)) return []
  const sinais = []

  const minhas = impressoes.filter(Boolean)
  if (minhas.length) {
    const [outras] = await db.query(
      `SELECT f.hash_visual FROM foto_anuncio f JOIN anuncio a ON a.id = f.anuncio_id
        WHERE f.hash_visual IS NOT NULL AND a.usuario_id <> ? AND a.status <> 'rascunho' AND a.id <> ?
        ORDER BY f.id DESC LIMIT 20000`,
      [usuarioId, anuncioId ?? 0],
    )
    if (outras.some((o) => minhas.some((m) => distancia(m, o.hash_visual) <= PARECIDA))) sinais.push('foto_repetida')
  }

  if (compararPreco) try {
    const { sugestao, total } = await sugerirPreco({ titulo: dados.titulo, condicao: dados.condicao ?? '', bairro_id: dados.bairro_id, ...(anuncioId ? { anuncio_id: anuncioId } : {}) }, usuarioId)
    if (sugestao && total >= MINIMO_PARA_COMPARAR_PRECO && Number(dados.preco) < sugestao.preco * PRECO_MUITO_BAIXO) sinais.push('preco_muito_baixo')
  } catch (erro) {
    // sem base de comparação (local não achado, título curto): não é sinal de risco
    if (!(erro.status < 500)) console.error('Não foi possível comparar o preço na análise de risco:', erro.message)
  }

  if (sinais.length) registrar('risco.verificacao_pedida', { usuario_id: usuarioId, anuncio_id: anuncioId, sinais })
  return sinais
}

// ---------------------------------------------------------------- verificação de posse

export const novoCodigo = () => `DU-${randomInt(1000, 10000)}`

// o anúncio fica 'verificacao' e ganha o código (numa transação junto com a criação ou a publicação)
export async function pedirVerificacao(conexao, anuncioId, sinais) {
  const codigo = novoCodigo()
  await conexao.query("UPDATE anuncio SET status = 'verificacao' WHERE id = ?", [anuncioId])
  await conexao.query(
    'INSERT INTO analise_risco (anuncio_id, sinais, codigo, expira_em) VALUES (?, ?, ?, NOW() + INTERVAL ? DAY)',
    [anuncioId, sinais.join(','), codigo, DIAS_PARA_VERIFICAR],
  )
  return codigo
}

// a verificação pendente do anúncio, para a dona (o código, o motivo e até quando vale)
export async function verificacaoPendente(anuncioId) {
  const [linhas] = await db.query(
    `SELECT id, sinais, codigo, criada_em, expira_em, expira_em < NOW() AS vencida FROM analise_risco
      WHERE anuncio_id = ? AND situacao = 'pendente' ORDER BY id DESC LIMIT 1`,
    [anuncioId],
  )
  const v = linhas[0]
  if (!v) return null
  const sinais = v.sinais.split(',').filter(Boolean)
  return {
    id: v.id,
    codigo: v.codigo,
    sinais,
    motivos: sinais.map((s) => DESCRICAO_DOS_SINAIS[s] ?? s),
    criada_em: v.criada_em,
    expira_em: v.expira_em,
    vencida: Boolean(v.vencida),
  }
}

// a foto da verificação já está em algum anúncio (de qualquer pessoa, inclusive o próprio)? Tem que ser nova.
export async function fotoJaUsada(impressao) {
  const [fotos] = await db.query('SELECT hash_visual FROM foto_anuncio WHERE hash_visual IS NOT NULL ORDER BY id DESC LIMIT 20000')
  return fotos.some((f) => distancia(impressao, f.hash_visual) <= PARECIDA)
}
