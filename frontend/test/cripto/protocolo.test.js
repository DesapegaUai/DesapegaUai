// Protocolo da criptografia do chat (src/services/cripto/protocolo.js). Roda com: npm run test:cripto
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import * as P from '../../src/services/cripto/protocolo.js'

const sutil = globalThis.crypto.subtle
const deHex = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16))
const falha = async (promessa) => { try { await promessa } catch (erro) { return erro } return null }

// comprador (usuário 11, chave 501) e vendedor (usuário 22, chave 702) na conversa 7
const A = await P.criarParDeChaves()
const B = await P.criarParDeChaves()
const impA = await P.impressaoDaChave(A.publica)
const impB = await P.impressaoDaChave(B.publica)
const metaAB = { conversaId: 7, remetenteId: 11, chaveRemetenteId: 501, chaveDestinatarioId: 702 }
const contextoAB = { conversaId: 7, impressaoRemetente: impA, impressaoDestinatario: impB }
const kDeA = await P.chaveDaConversa(A.privada, B.publica, contextoAB)
const kDeB = await P.chaveDaConversa(B.privada, A.publica, contextoAB)

describe('vetores oficiais da Web Crypto', () => {
  test('AES-256-GCM (GCM spec, caso 16)', async () => {
    const chave = await sutil.importKey('raw', deHex('feffe9928665731c6d6a8f9467308308feffe9928665731c6d6a8f9467308308'), 'AES-GCM', false, ['encrypt'])
    const saida = await sutil.encrypt({ name: 'AES-GCM', iv: deHex('cafebabefacedbaddecaf888'), additionalData: deHex('feedfacedeadbeeffeedfacedeadbeefabaddad2') }, chave,
      deHex('d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39'))
    assert.equal(P.hex(new Uint8Array(saida)), '522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662' + '76fc6ece0f4e1768cddf8853bb2d551b')
  })
  test('HKDF-SHA256 (RFC 5869, caso 1)', async () => {
    const base = await sutil.importKey('raw', deHex('0b'.repeat(22)), 'HKDF', false, ['deriveBits'])
    const saida = await sutil.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: deHex('000102030405060708090a0b0c'), info: deHex('f0f1f2f3f4f5f6f7f8f9') }, base, 42 * 8)
    assert.equal(P.hex(new Uint8Array(saida)), '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865')
  })
  test('ECDH P-256 (RFC 5903, seção 8.1)', async () => {
    const privada = await sutil.importKey('jwk', {
      kty: 'EC', crv: 'P-256',
      d: P.b64u(deHex('c88f01f510d9ac3f70a292daa2316de544e9aab8afe84049c62a9c57862d1433')),
      x: P.b64u(deHex('dad0b65394221cf9b051e1feca5787d098dfe637fc90b9ef945d0c3772581180')),
      y: P.b64u(deHex('5271a0461cdb8252d61f1c456fa3e59ab1f45b33accf5f58389e0577b8990bb3')),
    }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
    const publica = await P.importarPublica(deHex('04d12dfb5289c8d4f81208b70270398c342296970a0bccb74c736fc7554494bf6356fbf3ca366cc23e8157854c13c58d6aac23f046ada30f8353e74f33039872ab'))
    const segredo = await sutil.deriveBits({ name: 'ECDH', public: publica }, privada, 256)
    assert.equal(P.hex(new Uint8Array(segredo)), 'd6840f6b42f6edafd13116e0e12565202fef8e9ece7dce03812464d04b9442de')
  })
})

describe('chaves', () => {
  test('pública de 65 bytes no formato do banco; privada não exportável', async () => {
    assert.equal(A.publica.length, 65)
    assert.match(P.b64u(A.publica), P.FORMATO_DA_PUBLICA)
    assert.deepEqual(P.lerPublica(P.b64u(A.publica)), A.publica)
    assert.equal(A.privada.extractable, false)
    assert.ok(await falha(sutil.exportKey('jwk', A.privada)))
    assert.ok(await falha(sutil.exportKey('pkcs8', A.privada)))
  })
  test('as duas pessoas chegam à mesma chave da conversa; outro sentido e outra conversa dão outra', async () => {
    const { cifra } = await P.cifrarMensagem('teste', kDeA, metaAB)
    assert.equal((await P.abrirMensagem(cifra, kDeB, metaAB)).texto, 'teste')
    const kOutroSentido = await P.chaveDaConversa(B.privada, A.publica, { conversaId: 7, impressaoRemetente: impB, impressaoDestinatario: impA })
    const kOutraConversa = await P.chaveDaConversa(B.privada, A.publica, { ...contextoAB, conversaId: 8 })
    assert.ok(await falha(P.abrirMensagem(cifra, kOutroSentido, metaAB)))
    assert.ok(await falha(P.abrirMensagem(cifra, kOutraConversa, metaAB)))
  })
})

describe('mensagem', () => {
  test('ida e volta com acento e emoji, na regra do servidor (espaços e NFC)', async () => {
    const { cifra, id, edicao } = await P.cifrarMensagem('  Ainda está disponível? Busco às 18h 🚲  ', kDeA, metaAB)
    const aberta = await P.abrirMensagem(cifra, kDeB, metaAB)
    assert.deepEqual(aberta, { id, edicao: 0, texto: 'Ainda está disponível? Busco às 18h 🚲' })
    assert.equal(edicao, 0)
    assert.match(id, /^[0-9a-f]{32}$/)
    assert.equal((await P.abrirMensagem((await P.cifrarMensagem('Café com água', kDeA, metaAB)).cifra, kDeB, metaAB)).texto, 'Café com água')
  })
  test('cada envio tem id e cifra novos; a cifra não contém o texto', async () => {
    const um = await P.cifrarMensagem('combinado', kDeA, metaAB)
    const dois = await P.cifrarMensagem('combinado', kDeA, metaAB)
    assert.notEqual(um.cifra, dois.cifra)
    assert.notEqual(um.id, dois.id)
    assert.ok(!um.cifra.includes('combinado') && !um.cifra.includes(P.b64u(new TextEncoder().encode('combinado'))))
  })
  test('edição leva o mesmo id e o número da edição', async () => {
    const original = await P.cifrarMensagem('R$ 300', kDeA, metaAB)
    const editada = await P.cifrarMensagem('R$ 280', kDeA, metaAB, { id: original.id, edicao: 1 })
    assert.deepEqual(await P.abrirMensagem(editada.cifra, kDeB, metaAB), { id: original.id, edicao: 1, texto: 'R$ 280' })
  })
  test('pior caso (1000 emojis) cabe no formato do banco; 1001 e vazio são recusados', async () => {
    const { cifra } = await P.cifrarMensagem('🚲'.repeat(1000), kDeA, metaAB)
    assert.match(cifra, P.FORMATO_DA_CIFRA)
    assert.ok(cifra.length <= 5503, `${cifra.length}`)
    assert.equal((await falha(P.cifrarMensagem('🚲'.repeat(1001), kDeA, metaAB))).motivo, 'texto')
    assert.equal((await falha(P.cifrarMensagem('   ', kDeA, metaAB))).motivo, 'texto')
  })
  test('1 bit trocado em qualquer parte da cifra: não abre', async () => {
    const { cifra } = await P.cifrarMensagem('não mexa', kDeA, metaAB)
    const partes = cifra.split('.')
    for (let i = 1; i < partes.length; i++) {
      const bytes = P.deB64u(partes[i]); bytes[0] ^= 1
      const adulterada = partes.map((p, j) => (j === i ? P.b64u(bytes) : p)).join('.')
      assert.equal((await falha(P.abrirMensagem(adulterada, kDeB, metaAB)))?.motivo, 'adulterada', `parte ${i}`)
    }
  })
  test('servidor trocar conversa, remetente ou chave da mensagem: não abre', async () => {
    const { cifra } = await P.cifrarMensagem('não mexa', kDeA, metaAB)
    for (const troca of [{ conversaId: 8 }, { remetenteId: 22 }, { chaveRemetenteId: 502 }, { chaveDestinatarioId: 703 }]) {
      assert.equal((await falha(P.abrirMensagem(cifra, kDeB, { ...metaAB, ...troca })))?.motivo, 'adulterada', JSON.stringify(troca))
    }
  })
  test('o envelope de dentro precisa bater com o que o servidor diz (conversa, remetente e chaves autenticados por dentro)', () => {
    const envelope = new Uint8Array(P.TAMANHO_DO_CABECALHO + 2)
    const vista = new DataView(envelope.buffer)
    envelope[0] = 1
    vista.setUint32(17, 7); vista.setUint32(21, 11); vista.setUint32(25, 501); vista.setUint32(29, 702)
    envelope.set(new TextEncoder().encode('oi'), P.TAMANHO_DO_CABECALHO)
    assert.equal(P.lerEnvelope(envelope, metaAB).texto, 'oi')
    for (const troca of [{ conversaId: 8 }, { remetenteId: 22 }, { chaveRemetenteId: 1 }, { chaveDestinatarioId: 1 }]) {
      assert.throws(() => P.lerEnvelope(envelope, { ...metaAB, ...troca }), /não bate/)
    }
    envelope[0] = 2
    assert.throws(() => P.lerEnvelope(envelope, metaAB), /envelope inválido/)
  })
  test('quem só tem as chaves públicas e a cifra (o servidor) não abre', async () => {
    const { cifra } = await P.cifrarMensagem('segredo da negociação', kDeA, metaAB)
    const servidor = await P.criarParDeChaves()
    for (const chave of [await P.chaveDaConversa(servidor.privada, A.publica, contextoAB), await P.chaveDaConversa(servidor.privada, B.publica, contextoAB)]) {
      assert.ok(await falha(P.abrirMensagem(cifra, chave, metaAB)))
    }
  })
  test('denúncia: a chave de uma mensagem abre só ela', async () => {
    const um = await P.cifrarMensagem('me passa o código do celular', kDeA, metaAB)
    const dois = await P.cifrarMensagem('outra mensagem', kDeA, metaAB)
    const chaveDaMensagem = await P.abrirChaveDaMensagem(um.cifra, kDeB, metaAB)
    assert.equal((await P.abrirComChaveDaMensagem(um.cifra, chaveDaMensagem, metaAB)).texto, 'me passa o código do celular')
    assert.ok(await falha(P.abrirComChaveDaMensagem(dois.cifra, chaveDaMensagem, metaAB)))
  })
})

describe('código de segurança', () => {
  test('as duas pessoas veem os mesmos 60 dígitos; uma chave trocada pelo servidor muda o código', async () => {
    const deA = await P.codigoDeSeguranca({ usuarioId: 11, publica: A.publica }, { usuarioId: 22, publica: B.publica })
    const deB = await P.codigoDeSeguranca({ usuarioId: 22, publica: B.publica }, { usuarioId: 11, publica: A.publica })
    assert.equal(deA, deB)
    assert.match(deA, /^(\d{5} ){11}\d{5}$/)
    const falsa = await P.criarParDeChaves()
    assert.notEqual(deA, await P.codigoDeSeguranca({ usuarioId: 22, publica: B.publica }, { usuarioId: 11, publica: falsa.publica }))
  })
})
