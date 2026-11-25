// Repetição de mensagens, texto aberto em conversa cifrada e confiança nas chaves. Roda com: npm run test:cripto
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import * as C from '../../src/services/cripto/confiancaNasChaves.js'
import * as P from '../../src/services/cripto/protocolo.js'
import * as R from '../../src/services/cripto/registroDeMensagens.js'
import { classificar, fronteira } from '../../src/services/cripto/regrasDaConversa.js'

describe('repetição de mensagens (registroDeMensagens)', () => {
  test('a mesma cifra numa mensagem nova do servidor é recusada', () => {
    let registro = R.registrar(R.registroVazio(), { mensagemId: 10, id: 'aa', edicao: 0 })
    assert.deepEqual(R.avaliar(registro, { mensagemId: 10, id: 'aa', edicao: 0 }), { aceita: true, nova: false, editada: false })
    assert.deepEqual(R.avaliar(registro, { mensagemId: 15, id: 'aa', edicao: 0 }), { aceita: false, motivo: 'repetida' })
    registro = R.registrar(registro, { mensagemId: 10, id: 'aa', edicao: 2 })
    assert.deepEqual(R.avaliar(registro, { mensagemId: 15, id: 'aa', edicao: 3 }), { aceita: false, motivo: 'repetida' })
  })
  test('trocar o conteúdo de uma mensagem por outra cifra (outro id) é recusado', () => {
    const registro = R.registrar(R.registroVazio(), { mensagemId: 10, id: 'aa', edicao: 0 })
    assert.deepEqual(R.avaliar(registro, { mensagemId: 10, id: 'bb', edicao: 0 }), { aceita: false, motivo: 'trocada' })
  })
  test('edição antiga não substitui a nova; edição nova é aceita', () => {
    let registro = R.registrar(R.registroVazio(), { mensagemId: 10, id: 'aa', edicao: 0 })
    assert.deepEqual(R.avaliar(registro, { mensagemId: 10, id: 'aa', edicao: 1 }), { aceita: true, nova: false, editada: true })
    registro = R.registrar(registro, { mensagemId: 10, id: 'aa', edicao: 2 })
    assert.deepEqual(R.avaliar(registro, { mensagemId: 10, id: 'aa', edicao: 1 }), { aceita: false, motivo: 'edicao_antiga' })
    assert.deepEqual(R.avaliar(registro, { mensagemId: 10, id: 'aa', edicao: 0 }), { aceita: false, motivo: 'edicao_antiga' })
    assert.equal(R.proximaEdicao(registro, 'aa'), 3)
    assert.equal(R.proximaEdicao(registro, 'cc'), 1)
  })
  test('em lista, vale a primeira aparição na ordem do servidor (mesmo se a lista vier embaralhada)', () => {
    const { registro, resultados } = R.avaliarEmOrdem(R.registroVazio(), [
      { mensagemId: 30, id: 'aa', edicao: 0 }, // cópia
      { mensagemId: 12, id: 'aa', edicao: 0 }, // original
      { mensagemId: 20, id: 'bb', edicao: 0 },
    ])
    assert.equal(resultados.get(12).aceita, true)
    assert.equal(resultados.get(20).aceita, true)
    assert.deepEqual(resultados.get(30), { aceita: false, motivo: 'repetida' })
    assert.equal(registro.porMensagem['30'], undefined)
  })
  test('com cifras de verdade: o servidor reinsere uma cifra antiga como mensagem nova e ela é recusada', async () => {
    const A = await P.criarParDeChaves(); const B = await P.criarParDeChaves()
    const contexto = { conversaId: 7, impressaoRemetente: await P.impressaoDaChave(A.publica), impressaoDestinatario: await P.impressaoDaChave(B.publica) }
    const meta = { conversaId: 7, remetenteId: 11, chaveRemetenteId: 501, chaveDestinatarioId: 702 }
    const k = await P.chaveDaConversa(A.privada, B.publica, contexto)
    const { cifra } = await P.cifrarMensagem('Pode vir buscar', k, meta)
    const aberta = await P.abrirMensagem(cifra, k, meta) // a cópia abre: a cifra é válida
    const { resultados } = R.avaliarEmOrdem(R.registroVazio(), [
      { mensagemId: 100, ...aberta },
      { mensagemId: 140, ...(await P.abrirMensagem(cifra, k, meta)) },
    ])
    assert.equal(resultados.get(100).aceita, true)
    assert.deepEqual(resultados.get(140), { aceita: false, motivo: 'repetida' })
  })
})

describe('texto aberto em conversa com criptografia (regrasDaConversa)', () => {
  const texto = (id, enviada_em = '2026-11-25T12:00:00Z') => ({ id, texto: 'oi', enviada_em })
  test('texto aberto depois da primeira cifrada é recusado; antes dela é histórico', () => {
    assert.equal(classificar(texto(5), { fronteiraId: 10 }), 'historica')
    assert.equal(classificar(texto(11), { fronteiraId: 10 }), 'recusada')
  })
  test('texto aberto depois do início da criptografia neste aparelho é recusado', () => {
    const inicio = Date.parse('2026-11-25T13:00:00Z')
    assert.equal(classificar(texto(5, '2026-11-25T12:59:59Z'), { inicio }), 'historica')
    assert.equal(classificar(texto(5, '2026-11-25T13:00:00Z'), { inicio }), 'recusada')
  })
  test('cifrada, mídia (com legenda aberta) e apagada', () => {
    assert.equal(classificar({ id: 20, cifra: '1.x' }, { fronteiraId: 10 }), 'cifrada')
    assert.equal(classificar({ id: 20, texto: 'legenda', foto: { url: 'x' } }, { fronteiraId: 10 }), 'midia')
    assert.equal(classificar({ id: 20, apagada: true, texto: '' }, { fronteiraId: 10 }), 'apagada')
  })
  test('a fronteira guardada não sobe: esconder as cifradas antigas não libera texto aberto', () => {
    assert.equal(fronteira([{ id: 8, texto: 'a' }, { id: 12, cifra: 'c' }, { id: 15, cifra: 'c' }]), 12)
    assert.equal(fronteira([{ id: 40, cifra: 'c' }], 12), 12)
    assert.equal(fronteira([], null), null)
  })
})

describe('confiança nas chaves (confiancaNasChaves)', () => {
  test('primeiro uso aceita a chave sem conferir', () => {
    assert.deepEqual(C.avaliarChaveAtual(null, 'k1'), { situacao: 'primeiro_uso' })
    const registro = C.aceitarPrimeiroUso('k1', 1)
    assert.deepEqual(C.avaliarChaveAtual(registro, 'k1'), { situacao: 'ok', estado: 'aceita' })
    assert.equal(C.podeEnviar(registro, 'k1'), true)
    assert.equal(C.podeMostrar(registro, 'k1'), true)
  })
  test('chave diferente: envio travado e mensagens da chave nova retidas até uma decisão explícita', () => {
    let registro = C.marcarConferida(C.aceitarPrimeiroUso('k1', 1), 'k1', 2)
    assert.deepEqual(C.avaliarChaveAtual(registro, 'k2'), { situacao: 'mudou', anterior: 'k1', anteriorConferida: true, nova: 'k2' })
    registro = C.marcarPendente(registro, 'k2')
    assert.equal(C.podeEnviar(registro, 'k2'), false)
    assert.equal(C.podeEnviar(registro, 'k1'), false)
    assert.equal(C.podeMostrar(registro, 'k2'), false)
    assert.equal(C.podeMostrar(registro, 'k1'), true) // as mensagens antigas continuam abrindo
    assert.equal(C.avaliarChaveAtual(registro, 'k2').situacao, 'mudou')
  })
  test('aceitar sem conferir destrava, mas a chave nova fica como não conferida', () => {
    const registro = C.aceitarSemConferir(C.marcarPendente(C.marcarConferida(C.aceitarPrimeiroUso('k1'), 'k1'), 'k2'), 'k2')
    assert.equal(C.podeEnviar(registro, 'k2'), true)
    assert.equal(C.estadoDaChave(registro, 'k2'), 'aceita')
    assert.equal(C.estadoDaChave(registro, 'k1'), 'conferida')
  })
  test('conferir o código da chave nova destrava e marca como conferida', () => {
    const registro = C.marcarConferida(C.marcarPendente(C.aceitarPrimeiroUso('k1'), 'k2'), 'k2')
    assert.equal(C.podeEnviar(registro, 'k2'), true)
    assert.equal(C.estadoDaChave(registro, 'k2'), 'conferida')
    assert.deepEqual(C.avaliarChaveAtual(registro, 'k2'), { situacao: 'ok', estado: 'conferida' })
  })
  test('o servidor voltar para uma chave antiga também conta como troca', () => {
    const registro = C.aceitarSemConferir(C.marcarPendente(C.aceitarPrimeiroUso('k1'), 'k2'), 'k2')
    assert.equal(C.avaliarChaveAtual(registro, 'k1').situacao, 'mudou')
    assert.equal(C.podeEnviar(registro, 'k1'), false)
  })
})
