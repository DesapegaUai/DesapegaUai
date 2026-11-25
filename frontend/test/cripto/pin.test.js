// PIN de recuperação (src/services/cripto/pin.js). Roda com: npm run test:cripto
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { scryptAsync } from '@noble/hashes/scrypt.js'
import * as PIN from '../../src/services/cripto/pin.js'
import * as P from '../../src/services/cripto/protocolo.js'

const falha = async (promessa) => { try { await promessa } catch (erro) { return erro } return null }

describe('PIN de recuperação', () => {
  test('scrypt do @noble/hashes bate com os vetores do RFC 7914', async () => {
    const cod = (t) => new TextEncoder().encode(t)
    assert.equal(P.hex(await scryptAsync(cod('password'), cod('NaCl'), { N: 1024, r: 8, p: 16, dkLen: 64 })),
      'fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640')
    assert.equal(P.hex(await scryptAsync(cod('pleaseletmein'), cod('SodiumChloride'), { N: 16384, r: 8, p: 1, dkLen: 64 })),
      '7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887')
  })
  test('regras: pelo menos 8 caracteres, letras e números, nada óbvio', () => {
    for (const ruim of ['abc123', '12345678', 'abcdefghij', 'aaaaaaaaaa', 'senha12345', 'desapega2026']) {
      assert.throws(() => PIN.conferirPin(ruim), (erro) => erro.motivo === 'pin', ruim)
    }
    assert.equal(PIN.conferirPin('Viçosa2026'), 'Viçosa2026')
  })
  test('o PIN gerado tem 12 caracteres, letras e números, e passa nas regras', () => {
    const vistos = new Set()
    for (let i = 0; i < 50; i++) {
      const pin = PIN.gerarPin()
      assert.match(pin, /^[a-hjkmnp-z2-9]{12}$/)
      PIN.conferirPin(pin)
      vistos.add(pin)
    }
    assert.equal(vistos.size, 50)
  })
  test('a cópia abre só com o PIN certo, na conta e na chave certas', async () => {
    const par = await P.criarParDeChaves()
    const impressao = await P.impressaoDaChave(par.publica)
    const copia = await PIN.criarCopiaDeRecuperacao(par.d, 'Viçosa2026', { usuarioId: 11, impressao })
    assert.match(copia, PIN.FORMATO_DA_COPIA)
    assert.ok(copia.startsWith('1.17.'))
    const privada = await PIN.abrirCopiaDeRecuperacao(copia, 'Viçosa2026', { usuarioId: 11, publica: par.publica })
    assert.equal(privada.extractable, false)
    // a chave recuperada é a mesma: as duas abrem a mesma conversa
    const outro = await P.criarParDeChaves()
    const contexto = { conversaId: 1, impressaoRemetente: impressao, impressaoDestinatario: await P.impressaoDaChave(outro.publica) }
    const meta = { conversaId: 1, remetenteId: 11, chaveRemetenteId: 1, chaveDestinatarioId: 2 }
    const { cifra } = await P.cifrarMensagem('mensagem antiga', await P.chaveDaConversa(par.privada, outro.publica, contexto), meta)
    assert.equal((await P.abrirMensagem(cifra, await P.chaveDaConversa(privada, outro.publica, contexto), meta)).texto, 'mensagem antiga')

    assert.equal((await falha(PIN.abrirCopiaDeRecuperacao(copia, 'Viçosa2025', { usuarioId: 11, publica: par.publica })))?.motivo, 'pin_errado')
    assert.equal((await falha(PIN.abrirCopiaDeRecuperacao(copia, 'Viçosa2026', { usuarioId: 12, publica: par.publica })))?.motivo, 'pin_errado')
    assert.equal((await falha(PIN.abrirCopiaDeRecuperacao(copia, 'Viçosa2026', { usuarioId: 11, publica: outro.publica })))?.motivo, 'pin_errado')
    const adulterada = copia.slice(0, -2) + (copia.at(-2) === 'A' ? 'B' : 'A') + copia.at(-1)
    assert.equal((await falha(PIN.abrirCopiaDeRecuperacao(adulterada, 'Viçosa2026', { usuarioId: 11, publica: par.publica })))?.motivo, 'pin_errado')
    assert.equal((await falha(PIN.abrirCopiaDeRecuperacao(copia.replace(/^1\.17\./, '1.10.'), 'Viçosa2026', { usuarioId: 11, publica: par.publica })))?.motivo, 'formato')
  })
})
