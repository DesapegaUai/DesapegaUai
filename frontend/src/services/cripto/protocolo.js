// Criptografia de ponta a ponta do chat, versão 1: só o texto das mensagens.
// A especificação completa está em docs/criptografia-do-chat.md.
//
// Este arquivo só usa a Web Crypto e não guarda nada: roda igual no navegador e no Node (os testes da API
// usam este mesmo arquivo para montar as cifras). O PIN fica em pin.js, a memória do aparelho em
// armazenamentoLocal.js e as regras de repetição e de confiança nas chaves nos outros arquivos desta pasta.
//
// Peças:
// - chave da conta: par ECDH P-256; a privada nunca sai do aparelho (fica não exportável);
// - chave da conversa: ECDH + HKDF-SHA256, uma por sentido (de quem envia para quem recebe);
// - mensagem: chave aleatória só dela (AES-256-GCM), embrulhada com a chave da conversa;
// - dentro da cifra vai um envelope com o id da mensagem, a conversa, quem enviou, as duas chaves e o
//   número da edição. Quem recebe confere tudo isso com o que o servidor diz, e o registro de mensagens
//   (registroDeMensagens.js) recusa cifra repetida e edição antiga.

const sutil = globalThis.crypto.subtle
const codificar = (texto) => new TextEncoder().encode(texto)
const decodificar = (bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)

export const VERSAO = 1
export const LIMITE_DE_CARACTERES = 1000 // o mesmo do servidor (lerTexto): emoji conta 1
export const ITERACOES_DO_CODIGO = 5200 // código de segurança (a mesma ideia do número de segurança do Signal)
const MAIOR_ID = 0xffffffff // ids de conversa, usuário e chave cabem em 4 bytes no envelope
const MAIOR_EDICAO = 0xffff

// ---------------------------------------------------------------- erros

// motivo: 'formato', 'adulterada' (não abre ou o envelope não bate com o servidor), 'texto' (texto inválido)
export class ErroDeCriptografia extends Error {
  constructor(motivo, mensagem) {
    super(mensagem)
    this.name = 'ErroDeCriptografia'
    this.motivo = motivo
  }
}

// ---------------------------------------------------------------- formatos (iguais aos CHECKs do banco)

const B64U = '[A-Za-z0-9_-]'
// 1.<iv da mensagem>.<iv da chave>.<chave da mensagem embrulhada>.<envelope cifrado>
export const FORMATO_DA_CIFRA = new RegExp(`^1\\.(${B64U}{16})\\.(${B64U}{16})\\.(${B64U}{64})\\.(${B64U}{70,5402})$`)
// ponto não comprimido da curva P-256 (65 bytes)
export const FORMATO_DA_PUBLICA = new RegExp(`^${B64U}{87}$`)

export function b64u(bytes) {
  let binario = ''
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return btoa(binario).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function deB64u(texto) {
  if (typeof texto !== 'string' || !/^[A-Za-z0-9_-]*$/.test(texto) || texto.length % 4 === 1) {
    throw new ErroDeCriptografia('formato', 'base64url inválido')
  }
  const base64 = texto.replaceAll('-', '+').replaceAll('_', '/')
  return Uint8Array.from(atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4)), (letra) => letra.charCodeAt(0))
}

export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
export const aleatorio = (tamanho) => globalThis.crypto.getRandomValues(new Uint8Array(tamanho))

function idValido(valor, nome) {
  if (!Number.isSafeInteger(valor) || valor <= 0 || valor > MAIOR_ID) throw new ErroDeCriptografia('formato', `${nome} inválido`)
  return valor
}

// ---------------------------------------------------------------- chave da conta

// Gera exportável só para tirar a cópia de recuperação (PIN). O que fica guardado é a cópia não exportável;
// quem chamar apaga o `d` (d.fill(0)) assim que criar a cópia.
export async function criarParDeChaves() {
  const par = await sutil.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const publica = new Uint8Array(await sutil.exportKey('raw', par.publicKey))
  const d = deB64u((await sutil.exportKey('jwk', par.privateKey)).d)
  const privada = await importarPrivada(d, publica)
  return { publica, privada, d }
}

export function importarPrivada(d, publica) {
  const jwk = { kty: 'EC', crv: 'P-256', d: b64u(d), x: b64u(publica.subarray(1, 33)), y: b64u(publica.subarray(33, 65)), ext: false }
  return sutil.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
}

export function importarPublica(publica) {
  if (!(publica instanceof Uint8Array) || publica.length !== 65 || publica[0] !== 4) {
    throw new ErroDeCriptografia('formato', 'chave pública inválida')
  }
  return sutil.importKey('raw', publica, { name: 'ECDH', namedCurve: 'P-256' }, true, [])
}

export function lerPublica(textoB64u) {
  if (!FORMATO_DA_PUBLICA.test(textoB64u ?? '')) throw new ErroDeCriptografia('formato', 'chave pública inválida')
  return deB64u(textoB64u)
}

// A impressão é sempre calculada no aparelho, a partir da chave pública: nunca a que o servidor manda.
export async function impressaoDaChave(publica) {
  return hex(new Uint8Array(await sutil.digest('SHA-256', publica)))
}

// ---------------------------------------------------------------- chave da conversa (ECDH + HKDF)

const SAL_DA_CONVERSA = codificar('DesapegaUai E2EE v1')

export async function chaveDaConversa(minhaPrivada, publicaDoOutro, { conversaId, impressaoRemetente, impressaoDestinatario }) {
  if (!/^[0-9a-f]{64}$/.test(impressaoRemetente ?? '') || !/^[0-9a-f]{64}$/.test(impressaoDestinatario ?? '')) {
    throw new ErroDeCriptografia('formato', 'impressão inválida')
  }
  const segredo = await sutil.deriveBits({ name: 'ECDH', public: await importarPublica(publicaDoOutro) }, minhaPrivada, 256)
  const base = await sutil.importKey('raw', segredo, 'HKDF', false, ['deriveKey'])
  const info = codificar(`desapegauai/e2ee/v1/conversa/${idValido(conversaId, 'conversa')}/${impressaoRemetente}/${impressaoDestinatario}`)
  return sutil.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: SAL_DA_CONVERSA, info }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

// O que a mensagem leva junto sem cifrar (e que o envelope repete por dentro).
export function dadosAssociados({ conversaId, remetenteId, chaveRemetenteId, chaveDestinatarioId }) {
  return codificar(`desapegauai/e2ee/v1/mensagem|conversa=${idValido(conversaId, 'conversa')}|remetente=${idValido(remetenteId, 'remetente')}`
    + `|chaves=${idValido(chaveRemetenteId, 'chave do remetente')},${idValido(chaveDestinatarioId, 'chave do destinatário')}`)
}

// ---------------------------------------------------------------- texto

// mesma regra do lerTexto do servidor: tira espaços das pontas, NFC, de 1 a 1000 caracteres
export function prepararTexto(valor) {
  if (typeof valor !== 'string') throw new ErroDeCriptografia('texto', 'O texto precisa ser um texto.')
  const texto = valor.trim().normalize('NFC')
  const tamanho = [...texto].length
  if (tamanho < 1) throw new ErroDeCriptografia('texto', 'Escreva a mensagem.')
  if (tamanho > LIMITE_DE_CARACTERES) throw new ErroDeCriptografia('texto', `A mensagem pode ter no máximo ${LIMITE_DE_CARACTERES} caracteres.`)
  return texto
}

// ---------------------------------------------------------------- envelope (vai dentro da cifra)

// byte 0: versão (1) | 1-16: id da mensagem | 17-20: conversa | 21-24: remetente | 25-28: chave do remetente
// 29-32: chave do destinatário | 33-34: edição (0 = original) | 35 em diante: texto em UTF-8
export const TAMANHO_DO_CABECALHO = 35

function montarEnvelope(meta, id, edicao, texto) {
  const corpo = codificar(texto)
  const envelope = new Uint8Array(TAMANHO_DO_CABECALHO + corpo.length)
  const vista = new DataView(envelope.buffer)
  envelope[0] = VERSAO
  envelope.set(id, 1)
  vista.setUint32(17, meta.conversaId)
  vista.setUint32(21, meta.remetenteId)
  vista.setUint32(25, meta.chaveRemetenteId)
  vista.setUint32(29, meta.chaveDestinatarioId)
  vista.setUint16(33, edicao)
  envelope.set(corpo, TAMANHO_DO_CABECALHO)
  return envelope
}

// Abre o envelope e confere com o que o servidor diz da mensagem. Exportada porque o servidor faz a mesma
// conferência na denúncia.
export function lerEnvelope(bytes, meta) {
  if (bytes.length <= TAMANHO_DO_CABECALHO || bytes[0] !== VERSAO) throw new ErroDeCriptografia('adulterada', 'envelope inválido')
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const dentro = {
    conversaId: vista.getUint32(17),
    remetenteId: vista.getUint32(21),
    chaveRemetenteId: vista.getUint32(25),
    chaveDestinatarioId: vista.getUint32(29),
  }
  for (const campo of Object.keys(dentro)) {
    if (dentro[campo] !== meta[campo]) throw new ErroDeCriptografia('adulterada', `o envelope não bate com o servidor (${campo})`)
  }
  let texto
  try {
    texto = decodificar(bytes.subarray(TAMANHO_DO_CABECALHO))
  } catch {
    throw new ErroDeCriptografia('adulterada', 'texto inválido')
  }
  if (prepararTexto(texto) !== texto) throw new ErroDeCriptografia('adulterada', 'texto fora da regra')
  return { id: hex(bytes.subarray(1, 17)), edicao: vista.getUint16(33), texto }
}

// ---------------------------------------------------------------- mensagem

// Mensagem nova: sem `id` (sorteia 16 bytes). Edição: o mesmo `id` (hex) da original e `edicao` maior.
export async function cifrarMensagem(valor, chaveConversa, meta, { id = null, edicao = 0 } = {}) {
  const texto = prepararTexto(valor)
  dadosAssociados(meta) // confere os ids
  if (!Number.isInteger(edicao) || edicao < 0 || edicao > MAIOR_EDICAO) throw new ErroDeCriptografia('formato', 'edição inválida')
  if (id !== null && !/^[0-9a-f]{32}$/.test(id)) throw new ErroDeCriptografia('formato', 'id da mensagem inválido')
  const idBytes = id === null ? aleatorio(16) : Uint8Array.from(id.match(/../g), (h) => parseInt(h, 16))
  const aad = dadosAssociados(meta)
  const chaveDaMensagem = aleatorio(32)
  const ivMensagem = aleatorio(12)
  const ivChave = aleatorio(12)
  try {
    const chave = await sutil.importKey('raw', chaveDaMensagem, 'AES-GCM', false, ['encrypt'])
    const envelope = montarEnvelope(meta, idBytes, edicao, texto)
    const cifrado = new Uint8Array(await sutil.encrypt({ name: 'AES-GCM', iv: ivMensagem, additionalData: aad }, chave, envelope))
    const embrulhada = new Uint8Array(await sutil.encrypt({ name: 'AES-GCM', iv: ivChave, additionalData: aad }, chaveConversa, chaveDaMensagem))
    return { cifra: `1.${b64u(ivMensagem)}.${b64u(ivChave)}.${b64u(embrulhada)}.${b64u(cifrado)}`, id: hex(idBytes), edicao }
  } finally {
    chaveDaMensagem.fill(0)
  }
}

export function lerCifra(cifra) {
  const partes = typeof cifra === 'string' ? cifra.match(FORMATO_DA_CIFRA) : null
  if (!partes) throw new ErroDeCriptografia('formato', 'cifra fora do formato')
  const lida = { ivMensagem: deB64u(partes[1]), ivChave: deB64u(partes[2]), embrulhada: deB64u(partes[3]), cifrado: deB64u(partes[4]) }
  if (lida.ivMensagem.length !== 12 || lida.ivChave.length !== 12 || lida.embrulhada.length !== 48 || lida.cifrado.length <= TAMANHO_DO_CABECALHO + 16) {
    throw new ErroDeCriptografia('formato', 'cifra fora do formato')
  }
  return lida
}

// a chave só desta mensagem (é o que quem denuncia entrega, se consentir)
export async function abrirChaveDaMensagem(cifra, chaveConversa, meta) {
  const { ivChave, embrulhada } = lerCifra(cifra)
  try {
    return new Uint8Array(await sutil.decrypt({ name: 'AES-GCM', iv: ivChave, additionalData: dadosAssociados(meta) }, chaveConversa, embrulhada))
  } catch (erro) {
    if (erro instanceof ErroDeCriptografia) throw erro
    throw new ErroDeCriptografia('adulterada', 'a mensagem não abre com esta chave')
  }
}

export async function abrirComChaveDaMensagem(cifra, chaveDaMensagem, meta) {
  const { ivMensagem, cifrado } = lerCifra(cifra)
  let envelope
  try {
    const chave = await sutil.importKey('raw', chaveDaMensagem, 'AES-GCM', false, ['decrypt'])
    envelope = new Uint8Array(await sutil.decrypt({ name: 'AES-GCM', iv: ivMensagem, additionalData: dadosAssociados(meta) }, chave, cifrado))
  } catch (erro) {
    if (erro instanceof ErroDeCriptografia) throw erro
    throw new ErroDeCriptografia('adulterada', 'a mensagem não abre com esta chave')
  }
  return lerEnvelope(envelope, meta)
}

// devolve { texto, id, edicao }; erro ErroDeCriptografia se não abrir ou se o envelope não bater
export async function abrirMensagem(cifra, chaveConversa, meta) {
  const chaveDaMensagem = await abrirChaveDaMensagem(cifra, chaveConversa, meta)
  try {
    return await abrirComChaveDaMensagem(cifra, chaveDaMensagem, meta)
  } finally {
    chaveDaMensagem.fill(0)
  }
}

// ---------------------------------------------------------------- código de segurança (60 dígitos)

const juntar = (...partes) => {
  const total = new Uint8Array(partes.reduce((soma, p) => soma + p.length, 0))
  let pos = 0
  for (const parte of partes) { total.set(parte, pos); pos += parte.length }
  return total
}

async function metadeDoCodigo({ usuarioId, publica }) {
  let resumo = juntar(new Uint8Array([0, 0]), publica, codificar(String(idValido(usuarioId, 'usuário'))))
  for (let i = 0; i < ITERACOES_DO_CODIGO; i++) {
    resumo = new Uint8Array(await sutil.digest('SHA-512', juntar(resumo, publica)))
  }
  let digitos = ''
  for (let i = 0; i < 30; i += 5) {
    const valor = (((resumo[i] * 256 + resumo[i + 1]) * 256 + resumo[i + 2]) * 256 + resumo[i + 3]) * 256 + resumo[i + 4]
    digitos += String(valor % 100000).padStart(5, '0')
  }
  return digitos
}

// Calculado no aparelho, só com as duas chaves públicas e os dois ids. O servidor não manda código nenhum:
// se ele entregar uma chave falsa para um dos lados, os códigos das duas telas saem diferentes.
export async function codigoDeSeguranca(eu, outro) {
  const [minha, dele] = await Promise.all([metadeDoCodigo(eu), metadeDoCodigo(outro)])
  const codigo = minha <= dele ? minha + dele : dele + minha
  return codigo.match(/\d{5}/g).join(' ')
}
