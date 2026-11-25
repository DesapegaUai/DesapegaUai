// PIN de recuperação: cópia da chave privada cifrada com uma chave tirada do PIN.
//
// - scrypt do @noble/hashes 2.4.0 (auditado pela Cure53; a Web Crypto só tem PBKDF2, que não gasta memória):
//   N = 2^17, r = 8, p = 1 (128 MiB por tentativa), 32 bytes, sal aleatório de 16 bytes;
// - AES-256-GCM sobre o escalar privado (32 bytes), com o id da conta e a impressão da chave pública
//   como dados associados.
// - formato guardado no servidor: 1.<custo>.<sal>.<iv>.<cifra> (o custo fica na cópia para poder subir depois)
//
// O servidor só guarda a cópia. Limitar tentativas no site não protege quem tiver a cópia do banco ou de um
// backup: essa pessoa tenta fora do site, sem limite. Contra isso valem o scrypt e o tamanho do PIN (por
// isso o mínimo de 8 caracteres e a recomendação de 12 ou mais, aleatórios). Ver docs/criptografia-do-chat.md.
import { scryptAsync } from '@noble/hashes/scrypt.js'
import { ErroDeCriptografia, aleatorio, b64u, deB64u, impressaoDaChave, importarPrivada } from './protocolo.js'

const sutil = globalThis.crypto.subtle
const codificar = (texto) => new TextEncoder().encode(texto)

export const CUSTO_DO_PIN = 17 // N = 2^17
export const MINIMO_DE_CARACTERES = 8
export const RECOMENDADO_DE_CARACTERES = 12
export const FORMATO_DA_COPIA = /^1\.(1[5-9]|20)\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{64})$/

const PINS_OBVIOS = /^(.)\1+$|^(0123456789|1234567890|abcdefgh|qwertyui|senha123|password|desapega)/i

// Devolve o PIN normalizado ou lança ErroDeCriptografia('pin', mensagem para a tela).
export function conferirPin(pin) {
  if (typeof pin !== 'string') throw new ErroDeCriptografia('pin', 'Digite o PIN.')
  const limpo = pin.normalize('NFKC')
  if ([...limpo].length < MINIMO_DE_CARACTERES) throw new ErroDeCriptografia('pin', `O PIN precisa ter pelo menos ${MINIMO_DE_CARACTERES} caracteres.`)
  if (!/\p{L}/u.test(limpo) || !/\p{N}/u.test(limpo)) throw new ErroDeCriptografia('pin', 'O PIN precisa ter letras e números.')
  if (PINS_OBVIOS.test(limpo)) throw new ErroDeCriptografia('pin', 'Esse PIN é fácil de adivinhar. Escolha outro.')
  return limpo
}

// PIN aleatório de 12 caracteres, sem letras e números que se confundem (0/O, 1/l/I), com letras e números.
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789'
export function gerarPin(tamanho = RECOMENDADO_DE_CARACTERES) {
  for (;;) {
    let pin = ''
    // rejeição de amostra: descarta bytes que deixariam o sorteio desigual
    while (pin.length < tamanho) {
      for (const byte of aleatorio(tamanho * 2)) {
        if (byte < 256 - (256 % ALFABETO.length) && pin.length < tamanho) pin += ALFABETO[byte % ALFABETO.length]
      }
    }
    if (/\p{L}/u.test(pin) && /\p{N}/u.test(pin)) return pin
  }
}

const dadosDaCopia = ({ usuarioId, impressao }) => codificar(`desapegauai/e2ee/v1/recuperacao|usuario=${usuarioId}|impressao=${impressao}`)

async function chaveDoPin(pin, sal, custo) {
  const bytes = await scryptAsync(codificar(pin), sal, { N: 2 ** custo, r: 8, p: 1, dkLen: 32 })
  try {
    return await sutil.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
  } finally {
    bytes.fill(0)
  }
}

// d: escalar privado (32 bytes) que criarParDeChaves devolve; meta: { usuarioId, impressao }
export async function criarCopiaDeRecuperacao(d, pin, meta, custo = CUSTO_DO_PIN) {
  const sal = aleatorio(16)
  const iv = aleatorio(12)
  const chave = await chaveDoPin(conferirPin(pin), sal, custo)
  const cifrada = new Uint8Array(await sutil.encrypt({ name: 'AES-GCM', iv, additionalData: dadosDaCopia(meta) }, chave, d))
  return `1.${custo}.${b64u(sal)}.${b64u(iv)}.${b64u(cifrada)}`
}

// Devolve a chave privada (não exportável). PIN errado ou cópia adulterada: ErroDeCriptografia('pin_errado').
export async function abrirCopiaDeRecuperacao(copia, pin, { usuarioId, publica }) {
  const partes = typeof copia === 'string' ? copia.match(FORMATO_DA_COPIA) : null
  if (!partes) throw new ErroDeCriptografia('formato', 'cópia de recuperação fora do formato')
  const chave = await chaveDoPin(String(pin).normalize('NFKC'), deB64u(partes[2]), Number(partes[1]))
  const impressao = await impressaoDaChave(publica)
  let d
  try {
    d = new Uint8Array(await sutil.decrypt({ name: 'AES-GCM', iv: deB64u(partes[3]), additionalData: dadosDaCopia({ usuarioId, impressao }) }, chave, deB64u(partes[4])))
  } catch {
    throw new ErroDeCriptografia('pin_errado', 'PIN errado.')
  }
  try {
    return await importarPrivada(d, publica)
  } finally {
    d.fill(0)
  }
}
