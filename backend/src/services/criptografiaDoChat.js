// Criptografia de ponta a ponta do texto do chat, do lado do servidor (versão experimental).
// Especificação: docs/criptografia-do-chat.md. O navegador faz tudo em frontend/src/services/cripto/.
//
// O servidor NÃO abre mensagem nenhuma: ele confere o formato, guarda e entrega a cifra. A única exceção é
// a denúncia: quem denuncia pode entregar, com consentimento, a chave de UMA mensagem, e o servidor abre só
// aquela para conferir o texto. A chave não é guardada.
import crypto from 'node:crypto'
import { env } from '../config/env.js'
import { erroHttp } from '../utils/erroHttp.js'
import { lerId } from '../utils/validacao.js'

// iguais aos CHECKs do schema.sql e ao protocolo.js do site
const FORMATO_DA_CIFRA = /^1\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{64})\.([A-Za-z0-9_-]{70,5402})$/
const FORMATO_DA_PUBLICA = /^[A-Za-z0-9_-]{87}$/
const FORMATO_DA_COPIA = /^1\.(1[5-9]|20)\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$/
const TAMANHO_DO_CABECALHO = 35 // envelope: versão, id (16), conversa, remetente, as duas chaves (4 cada), edição (2)

export const criptografiaLigada = () => env.e2eeChat

// Com a criptografia desligada (o padrão, e sempre no site publicado), as rotas dela respondem 404.
export function exigirCriptografiaLigada() {
  if (!env.e2eeChat) throw erroHttp(404, 'A criptografia de ponta a ponta está desligada neste servidor.')
}

const deB64u = (texto) => Buffer.from(texto, 'base64url')

// Chave pública ECDH P-256 (ponto não comprimido de 65 bytes, em base64url). Recusa ponto fora da curva.
// A impressão (SHA-256 em hexadecimal) é calculada aqui, nunca recebida.
export function lerPublica(valor) {
  if (typeof valor !== 'string' || !FORMATO_DA_PUBLICA.test(valor)) throw erroHttp(400, 'Chave pública inválida (campo publica).')
  const bytes = deB64u(valor)
  if (bytes.length !== 65 || bytes[0] !== 4) throw erroHttp(400, 'Chave pública inválida (campo publica).')
  try {
    crypto.createPublicKey({
      key: { kty: 'EC', crv: 'P-256', x: bytes.subarray(1, 33).toString('base64url'), y: bytes.subarray(33).toString('base64url') },
      format: 'jwk',
    })
  } catch {
    throw erroHttp(400, 'Chave pública inválida: o ponto não está na curva P-256.')
  }
  return { publica: valor, impressao: crypto.createHash('sha256').update(bytes).digest('hex') }
}

// Cópia da chave privada cifrada com o PIN (o servidor só guarda; não consegue abrir).
export function lerCopiaDoPin(valor, { obrigatoria = false } = {}) {
  if (valor === undefined || valor === null) {
    if (obrigatoria) throw erroHttp(400, 'Envie a cópia de recuperação (campo copia_pin).')
    return null
  }
  if (typeof valor !== 'string' || !FORMATO_DA_COPIA.test(valor)) throw erroHttp(400, 'Cópia de recuperação inválida (campo copia_pin).')
  return valor
}

function partesDaCifra(cifra) {
  const partes = typeof cifra === 'string' ? cifra.match(FORMATO_DA_CIFRA) : null
  if (!partes) return null
  const lida = { ivMensagem: deB64u(partes[1]), ivChave: deB64u(partes[2]), embrulhada: deB64u(partes[3]), cifrado: deB64u(partes[4]) }
  const certa = lida.ivMensagem.length === 12 && lida.ivChave.length === 12 && lida.embrulhada.length === 48 && lida.cifrado.length > TAMANHO_DO_CABECALHO + 16
  return certa ? lida : null
}

// Lê { cifra, chave_remetente_id, chave_destinatario_id } do corpo. Sem cifra: null (mensagem sem criptografia).
export function lerCifrada(corpo) {
  if (corpo?.cifra === undefined || corpo?.cifra === null) return null
  if (!partesDaCifra(corpo.cifra)) throw erroHttp(400, 'Mensagem cifrada fora do formato (campo cifra).')
  return {
    cifra: corpo.cifra,
    chaveRemetenteId: lerId(corpo.chave_remetente_id, 'chave_remetente_id'),
    chaveDestinatarioId: lerId(corpo.chave_destinatario_id, 'chave_destinatario_id'),
  }
}

const dadosAssociados = (m) =>
  Buffer.from(`desapegauai/e2ee/v1/mensagem|conversa=${m.conversa_id}|remetente=${m.remetente_id}|chaves=${m.chave_remetente_id},${m.chave_destinatario_id}`)

// Denúncia: abre UMA mensagem (linha do banco) com a chave dela, entregue por quem denuncia, e devolve o
// texto. Confere também o envelope de dentro (conversa, remetente e chaves iguais aos do banco).
export function abrirParaDenuncia(linha, chaveDaMensagem) {
  const recusa = () => erroHttp(422, `A chave entregue não abre a mensagem ${linha.id}.`)
  const partes = partesDaCifra(linha.cifra)
  if (!partes || typeof chaveDaMensagem !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(chaveDaMensagem)) throw recusa()
  let envelope
  try {
    const decifrador = crypto.createDecipheriv('aes-256-gcm', deB64u(chaveDaMensagem), partes.ivMensagem)
    decifrador.setAAD(dadosAssociados(linha))
    decifrador.setAuthTag(partes.cifrado.subarray(-16))
    envelope = Buffer.concat([decifrador.update(partes.cifrado.subarray(0, -16)), decifrador.final()])
  } catch {
    throw recusa()
  }
  const dentro = [envelope.readUInt32BE(17), envelope.readUInt32BE(21), envelope.readUInt32BE(25), envelope.readUInt32BE(29)]
  const doBanco = [linha.conversa_id, linha.remetente_id, linha.chave_remetente_id, linha.chave_destinatario_id]
  if (envelope[0] !== 1 || dentro.some((valor, i) => valor !== doBanco[i])) throw recusa()
  let texto
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(envelope.subarray(TAMANHO_DO_CABECALHO))
  } catch {
    throw recusa()
  }
  if (!texto.trim() || texto !== texto.trim().normalize('NFC') || [...texto].length > 1000) throw recusa()
  return texto
}
