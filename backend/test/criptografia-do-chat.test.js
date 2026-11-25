// Criptografia de ponta a ponta no texto do chat (versão experimental, docs/criptografia-do-chat.md).
// As cifras são montadas com o MESMO arquivo que o site usa (frontend/src/services/cripto/protocolo.js),
// então o teste confere que o servidor aceita, guarda e entrega exatamente o que o navegador produz.
// Conversa 1 do seed: Larissa (2) comprando do Diego (1); o usuário 3 não participa.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { after, before, describe, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { io as conectarSocket } from 'socket.io-client'

process.env.PERMITIR_LOGIN_TESTE = 'true'
const { app } = await import('../src/app.js')
const { db } = await import('../src/config/db.js')
const { env } = await import('../src/config/env.js')
const { encerrarSocket, iniciarSocket } = await import('../src/socket.js')
const programadas = await import('../src/services/mensagemProgramadaService.js')
const P = await import('../../frontend/src/services/cripto/protocolo.js')

const servidor = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)) })
iniciarSocket(servidor)
const origem = `http://127.0.0.1:${servidor.address().port}`
const base = `${origem}/api`
const marca = `e2ee-teste-${Date.now()}`
let larissa, diego, terceiro

async function chamar(metodo, caminho, { cookie, json } = {}) {
  const headers = cookie ? { Cookie: cookie } : {}
  if (json !== undefined) headers['Content-Type'] = 'application/json'
  const r = await fetch(base + caminho, { method: metodo, headers, body: json !== undefined ? JSON.stringify(json) : undefined })
  const t = await r.text()
  return { status: r.status, dados: t ? JSON.parse(t) : null, texto: t }
}
const entrar = async (id) => (await fetch(`${base}/auth/teste`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario_id: id }) })).headers.getSetCookie()[0].split(';')[0]

// as chaves de cada pessoa ficam só aqui (no site, no IndexedDB do navegador)
const pessoas = {}
async function cadastrarChave(nome, cookie, usuarioId) {
  const par = await P.criarParDeChaves()
  const r = await chamar('POST', '/cripto/minha-chave', { cookie, json: { publica: P.b64u(par.publica) } })
  assert.equal(r.status, 201, r.texto)
  pessoas[nome] = { ...par, usuarioId, chaveId: r.dados.chave.id, impressao: await P.impressaoDaChave(par.publica) }
  return r
}
// cifra como o navegador: chave da conversa (ECDH + HKDF) e envelope com id e edição
async function cifrar(texto, de, para, { id = null, edicao = 0, conversaId = 1 } = {}) {
  const k = await P.chaveDaConversa(de.privada, para.publica, { conversaId, impressaoRemetente: de.impressao, impressaoDestinatario: para.impressao })
  const meta = { conversaId, remetenteId: de.usuarioId, chaveRemetenteId: de.chaveId, chaveDestinatarioId: para.chaveId }
  const { cifra, id: idDaMensagem } = await P.cifrarMensagem(texto, k, meta, { id, edicao })
  return { corpo: { cifra, chave_remetente_id: de.chaveId, chave_destinatario_id: para.chaveId }, id: idDaMensagem, k, meta }
}
async function abrirComoQuemRecebe(mensagem, quemRecebe, quemEnviou) {
  const k = await P.chaveDaConversa(quemRecebe.privada, quemEnviou.publica, { conversaId: mensagem.conversa_id, impressaoRemetente: quemEnviou.impressao, impressaoDestinatario: quemRecebe.impressao })
  return P.abrirMensagem(mensagem.cifra, k, { conversaId: mensagem.conversa_id, remetenteId: mensagem.remetente_id, chaveRemetenteId: mensagem.chave_remetente_id, chaveDestinatarioId: mensagem.chave_destinatario_id })
}

async function limpar() {
  await db.query('DELETE FROM denuncia WHERE conversa_id = 1 AND denunciante_id = 1')
  await db.query('DELETE FROM mensagem_programada WHERE conversa_id = 1')
  await db.query('DELETE FROM mensagem WHERE conversa_id = 1 AND (cifra IS NOT NULL OR chave_remetente_id IS NOT NULL OR texto LIKE ?)', [`${marca}%`])
  await db.query("DELETE FROM notificacao WHERE tipo = 'seguranca_chat'")
  await db.query('DELETE FROM chave_cripto WHERE usuario_id IN (1, 2, 3)')
}

before(async () => {
  larissa = await entrar(2); diego = await entrar(1); terceiro = await entrar(3)
  await limpar()
})
after(async () => {
  env.e2eeChat = false
  await limpar()
  await encerrarSocket(); servidor.close(); servidor.closeAllConnections(); await db.end()
})

describe('Criptografia desligada (o padrão, e sempre no site publicado)', () => {
  test('no site publicado não liga nem com E2EE_CHAT=true', () => {
    const codigo = `import('${pathToFileURL(path.resolve('src/config/env.js')).href}').then(({ env }) => console.log(env.e2eeChat))`
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], {
      env: { ...process.env, NODE_ENV: 'production', E2EE_CHAT: 'true', JWT_SEGREDO: 'x'.repeat(64), NODE_TEST_CONTEXT: '' },
      encoding: 'utf8',
    })
    assert.equal(r.stdout.trim(), 'false', r.stderr)
  })

  test('as rotas respondem 404 e o chat continua como antes', async () => {
    env.e2eeChat = false
    assert.deepEqual((await chamar('GET', '/cripto/estado')).dados, { ativa: false })
    assert.equal((await chamar('GET', '/cripto/minha-chave', { cookie: larissa })).status, 404)
    assert.equal((await chamar('GET', '/conversas/1/chaves', { cookie: larissa })).status, 404)
    const cifra = `1.${'a'.repeat(16)}.${'b'.repeat(16)}.${'c'.repeat(64)}.${'d'.repeat(80)}`
    const r = await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: { cifra, chave_remetente_id: 1, chave_destinatario_id: 2 } })
    assert.equal(r.status, 400, r.texto)
    const aberta = await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: { texto: `${marca} sem criptografia` } })
    assert.equal(aberta.status, 201, aberta.texto)
  })
})

describe('Criptografia ligada (desenvolvimento)', () => {
  before(() => { env.e2eeChat = true })

  test('precisa de login', async () => {
    assert.deepEqual((await chamar('GET', '/cripto/estado')).dados, { ativa: true })
    for (const [metodo, caminho] of [['GET', '/cripto/minha-chave'], ['POST', '/cripto/minha-chave'], ['POST', '/cripto/minha-chave/trocar'],
      ['PUT', '/cripto/minha-chave/copia'], ['GET', '/cripto/minhas-copias'], ['GET', '/cripto/chaves/1'], ['GET', '/conversas/1/chaves']]) {
      assert.equal((await chamar(metodo, caminho)).status, 401, caminho)
    }
  })

  test('chave pública: recusa formato errado e ponto fora da curva; a impressão é calculada pelo servidor', async () => {
    const bytes = new Uint8Array(65); bytes[0] = 4; bytes.fill(7, 1)
    for (const publica of [undefined, '', 'x'.repeat(87), P.b64u(new Uint8Array(65)), P.b64u(bytes)]) {
      assert.equal((await chamar('POST', '/cripto/minha-chave', { cookie: larissa, json: { publica } })).status, 400, String(publica))
    }
    assert.match((await chamar('POST', '/cripto/minha-chave', { cookie: larissa, json: { publica: P.b64u(bytes) } })).dados.erro, /curva/)
    const r = await cadastrarChave('larissa', larissa, 2)
    assert.equal(r.dados.chave.impressao, pessoas.larissa.impressao)
    assert.equal(r.dados.chave.tem_copia, false)
    // segunda chave ativa e a mesma chave em outra conta: 409
    assert.equal((await chamar('POST', '/cripto/minha-chave', { cookie: larissa, json: { publica: P.b64u((await P.criarParDeChaves()).publica) } })).status, 409)
    assert.equal((await chamar('POST', '/cripto/minha-chave', { cookie: terceiro, json: { publica: P.b64u(pessoas.larissa.publica) } })).status, 409)
    await cadastrarChave('diego', diego, 1)
  })

  test('as chaves da conversa: a minha e a da outra pessoa; quem não participa não vê', async () => {
    const r = await chamar('GET', '/conversas/1/chaves', { cookie: larissa })
    assert.equal(r.status, 200)
    assert.equal(r.dados.minha.id, pessoas.larissa.chaveId)
    assert.equal(r.dados.outra.id, pessoas.diego.chaveId)
    assert.equal(r.dados.outra.publica, P.b64u(pessoas.diego.publica))
    assert.equal(r.dados.outra.tem_copia, undefined) // a cópia do PIN dos outros nunca aparece
    assert.equal((await chamar('GET', '/conversas/1/chaves', { cookie: terceiro })).status, 403)
  })

  test('texto aberto é recusado pela API, pelo tempo real e na programada', async () => {
    assert.equal((await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: { texto: `${marca} aberto` } })).status, 400)
    const programada = await chamar('POST', '/conversas/1/programadas', { cookie: larissa, json: { texto: `${marca} aberto`, enviar_em: new Date(Date.now() + 3600e3).toISOString() } })
    assert.equal(programada.status, 400)
    const socket = conectarSocket(origem, { path: '/api/socket.io', transports: ['websocket'], extraHeaders: { Cookie: larissa }, reconnection: false })
    try {
      await new Promise((ok, erro) => { socket.on('connect', ok); socket.on('connect_error', erro) })
      const resposta = await socket.timeout(5000).emitWithAck('enviar_mensagem', { conversa_id: 1, texto: `${marca} aberto` })
      assert.equal(resposta.ok, false)
      assert.match(resposta.erro, /cifrada/)
      // a cifrada passa pelo tempo real
      const { corpo } = await cifrar(`${marca} pelo tempo real`, pessoas.larissa, pessoas.diego)
      const cifrada = await socket.timeout(5000).emitWithAck('enviar_mensagem', { conversa_id: 1, ...corpo })
      assert.equal(cifrada.ok, true, cifrada.erro)
      assert.equal(cifrada.mensagem.texto, '')
    } finally {
      socket.close()
    }
    const [[{ abertas }]] = await db.query('SELECT COUNT(*) AS abertas FROM mensagem WHERE texto = ?', [`${marca} aberto`])
    assert.equal(Number(abertas), 0)
  })

  test('mensagem cifrada: o servidor guarda e entrega, mas o texto não aparece em lugar nenhum dele', async () => {
    const texto = `${marca} fecho por R$ 280 se buscar hoje`
    const { corpo } = await cifrar(texto, pessoas.larissa, pessoas.diego)
    const r = await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: corpo })
    assert.equal(r.status, 201, r.texto)
    assert.equal(r.dados.mensagem.texto, '')
    assert.equal(r.dados.mensagem.cifra, corpo.cifra)

    // no banco: texto vazio e só a cifra; o texto e a marca não aparecem em nenhuma coluna de texto do chat nem dos avisos
    const [[linha]] = await db.query('SELECT texto, cifra FROM mensagem WHERE id = ?', [r.dados.mensagem.id])
    assert.deepEqual(linha, { texto: '', cifra: corpo.cifra })
    const [[{ vazou }]] = await db.query(
      `SELECT (SELECT COUNT(*) FROM mensagem WHERE texto LIKE ? OR cifra LIKE ?)
            + (SELECT COUNT(*) FROM notificacao WHERE texto LIKE ? OR titulo LIKE ?) AS vazou`,
      [`%fecho por R$ 280%`, `%${marca}%`, `%fecho por%`, `%fecho por%`])
    assert.equal(Number(vazou), 0)

    // quem recebe abre com a própria chave privada
    const lista = await chamar('GET', '/conversas/1/mensagens', { cookie: diego })
    const recebida = lista.dados.mensagens.find((m) => m.id === r.dados.mensagem.id)
    assert.equal((await abrirComoQuemRecebe(recebida, pessoas.diego, pessoas.larissa)).texto, texto)

    // a lista de conversas leva a cifra da última mensagem (o navegador abre)
    const conversas = await chamar('GET', '/conversas', { cookie: diego })
    const conversa = conversas.dados.itens.find((c) => c.id === 1)
    assert.equal(conversa.ultima_mensagem.cifra, corpo.cifra)
    assert.equal(conversa.ultima_mensagem.texto, '')
  })

  test('cifra fora do formato, com texto junto ou com chaves que não são das pessoas da conversa: recusada', async () => {
    const { corpo } = await cifrar(`${marca} x`, pessoas.larissa, pessoas.diego)
    const enviar = (json) => chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json })
    assert.equal((await enviar({ ...corpo, cifra: corpo.cifra.replace(/^1\./, '2.') })).status, 400)
    assert.equal((await enviar({ ...corpo, cifra: `${corpo.cifra}=` })).status, 400)
    assert.equal((await enviar({ ...corpo, texto: 'oi' })).status, 400)
    assert.equal((await enviar({ ...corpo, chave_remetente_id: pessoas.diego.chaveId })).status, 400) // chave do outro como se fosse a minha
    assert.equal((await enviar({ ...corpo, chave_destinatario_id: pessoas.larissa.chaveId })).status, 400)
    assert.equal((await enviar({ ...corpo, chave_destinatario_id: 99999999 })).status, 400)
    assert.equal((await chamar('POST', '/conversas/1/mensagens', { cookie: terceiro, json: corpo })).status, 403) // nem participa
  })

  test('edição cifrada troca a cifra (mesmo id, edição maior); texto aberto numa cifrada é recusado', async () => {
    const original = await cifrar(`${marca} R$ 300`, pessoas.larissa, pessoas.diego)
    const enviada = (await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: original.corpo })).dados.mensagem
    assert.equal((await chamar('PATCH', `/conversas/1/mensagens/${enviada.id}`, { cookie: larissa, json: { texto: 'R$ 280' } })).status, 400)
    const edicao = await cifrar(`${marca} R$ 280`, pessoas.larissa, pessoas.diego, { id: original.id, edicao: 1 })
    const r = await chamar('PATCH', `/conversas/1/mensagens/${enviada.id}`, { cookie: larissa, json: edicao.corpo })
    assert.equal(r.status, 200, r.texto)
    assert.equal(r.dados.mensagem.editada, true)
    assert.deepEqual(await abrirComoQuemRecebe(r.dados.mensagem, pessoas.diego, pessoas.larissa), { id: original.id, edicao: 1, texto: `${marca} R$ 280` })
    assert.equal((await chamar('PATCH', `/conversas/1/mensagens/${enviada.id}`, { cookie: diego, json: edicao.corpo })).status, 403)
  })

  test('"apagar para todos" tira a cifra do banco', async () => {
    const { corpo } = await cifrar(`${marca} apagar`, pessoas.larissa, pessoas.diego)
    const enviada = (await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: corpo })).dados.mensagem
    const r = await chamar('DELETE', `/conversas/1/mensagens/${enviada.id}?para=todos`, { cookie: larissa })
    assert.equal(r.status, 200)
    assert.equal(r.dados.mensagem.cifra, undefined)
    const [[linha]] = await db.query('SELECT cifra, chave_remetente_id FROM mensagem WHERE id = ?', [enviada.id])
    assert.deepEqual(linha, { cifra: null, chave_remetente_id: null })
  })

  test('programada cifrada: o navegador cifra ao programar e a cifra sai igual na hora', async () => {
    const { corpo } = await cifrar(`${marca} programada`, pessoas.larissa, pessoas.diego)
    const r = await chamar('POST', '/conversas/1/programadas', { cookie: larissa, json: { ...corpo, enviar_em: new Date(Date.now() + 3600e3).toISOString() } })
    assert.equal(r.status, 201, r.texto)
    assert.equal(r.dados.programada.texto, '')
    assert.equal(r.dados.programada.cifra, corpo.cifra)
    const enviada = await programadas.enviarAgora(1, r.dados.programada.id, 2)
    assert.equal(enviada.cifra, corpo.cifra)
    assert.equal(enviada.texto, '')
  })

  test('troca de chave: a antiga fica guardada e a cifra para a chave antiga passa a ser recusada (409)', async () => {
    const antiga = await cifrar(`${marca} para a chave antiga`, pessoas.larissa, pessoas.diego)
    const nova = await P.criarParDeChaves()
    const r = await chamar('POST', '/cripto/minha-chave/trocar', { cookie: diego, json: { publica: P.b64u(nova.publica) } })
    assert.equal(r.status, 201, r.texto)
    const [[guardada]] = await db.query('SELECT ativa, substituida_em FROM chave_cripto WHERE id = ?', [pessoas.diego.chaveId])
    assert.equal(guardada.ativa, null)
    assert.ok(guardada.substituida_em)
    assert.equal((await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: antiga.corpo })).status, 409)
    // a chave antiga continua visível para quem conversa (para abrir as mensagens antigas)
    assert.equal((await chamar('GET', `/cripto/chaves/${pessoas.diego.chaveId}`, { cookie: larissa })).dados.chave.ativa, false)
    pessoas.diegoAntigo = pessoas.diego
    pessoas.diego = { ...nova, usuarioId: 1, chaveId: r.dados.chave.id, impressao: await P.impressaoDaChave(nova.publica) }
  })

  test('chave pelo id: a própria e a de quem conversa; de outra pessoa não', async () => {
    assert.equal((await chamar('GET', `/cripto/chaves/${pessoas.larissa.chaveId}`, { cookie: larissa })).status, 200)
    assert.equal((await chamar('GET', `/cripto/chaves/${pessoas.larissa.chaveId}`, { cookie: diego })).status, 200)
    assert.equal((await chamar('GET', `/cripto/chaves/${pessoas.larissa.chaveId}`, { cookie: terceiro })).status, 403)
    assert.equal((await chamar('GET', '/cripto/chaves/99999999', { cookie: larissa })).status, 404)
  })

  test('denúncia: só com consentimento; o servidor abre só a mensagem entregue e confere o texto', async () => {
    const ruim = await cifrar(`${marca} me passa o código que chegou no seu celular`, pessoas.larissa, pessoas.diego)
    const outra = await cifrar(`${marca} outra mensagem que continua fechada`, pessoas.larissa, pessoas.diego)
    const m1 = (await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: ruim.corpo })).dados.mensagem
    const m2 = (await chamar('POST', '/conversas/1/mensagens', { cookie: larissa, json: outra.corpo })).dados.mensagem
    const k = await P.chaveDaConversa(pessoas.diego.privada, pessoas.larissa.publica, { conversaId: 1, impressaoRemetente: pessoas.larissa.impressao, impressaoDestinatario: pessoas.diego.impressao })
    const chave = P.b64u(await P.abrirChaveDaMensagem(m1.cifra, k, ruim.meta))
    const denunciar = (json) => chamar('POST', '/conversas/1/denuncia', { cookie: diego, json: { motivo: 'golpe', ...json } })

    assert.equal((await denunciar({ mensagens: [{ id: m1.id, chave }] })).status, 400) // sem consentimento
    assert.equal((await denunciar({ mensagens: [{ id: m1.id, chave }], consentimento: 'sim' })).status, 400)
    assert.equal((await denunciar({ mensagens: [{ id: m2.id, chave }], consentimento: true })).status, 422) // a chave de uma não abre a outra
    assert.equal((await denunciar({ mensagens: [{ id: m1.id, chave: P.b64u(new Uint8Array(32)) }], consentimento: true })).status, 422)
    assert.equal((await denunciar({ mensagens: [{ id: 999999, chave }], consentimento: true })).status, 404)
    assert.equal((await denunciar({ mensagens: Array.from({ length: 11 }, (_, i) => ({ id: i + 1 })), consentimento: true })).status, 400)

    const r = await denunciar({ mensagens: [{ id: m1.id, chave }], consentimento: true })
    assert.equal(r.status, 201, r.texto)
    assert.equal(r.dados.denuncia.mensagens_entregues, 1)
    const [guardadas] = await db.query('SELECT dm.mensagem_id, dm.remetente_id, dm.texto, dm.cifrada FROM denuncia_mensagem dm WHERE dm.denuncia_id = ?', [r.dados.denuncia.id])
    assert.deepEqual(guardadas, [{ mensagem_id: m1.id, remetente_id: 2, texto: `${marca} me passa o código que chegou no seu celular`, cifrada: 1 }])
    const [[{ vazou }]] = await db.query('SELECT COUNT(*) AS vazou FROM denuncia_mensagem WHERE texto LIKE ?', ['%continua fechada%'])
    assert.equal(Number(vazou), 0)
  })

  test('cópia do PIN: formato conferido, só a própria pessoa baixa, e cada download avisa no sininho', async () => {
    const copia = `1.17.${'a'.repeat(22)}.${'b'.repeat(16)}.${'c'.repeat(64)}`
    assert.equal((await chamar('PUT', '/cripto/minha-chave/copia', { cookie: larissa, json: { copia_pin: 'senha' } })).status, 400)
    assert.equal((await chamar('PUT', '/cripto/minha-chave/copia', { cookie: larissa, json: { copia_pin: copia.replace('1.17.', '1.10.') } })).status, 400)
    assert.equal((await chamar('PUT', '/cripto/minha-chave/copia', { cookie: terceiro, json: { copia_pin: copia } })).status, 404) // sem chave
    const r = await chamar('PUT', '/cripto/minha-chave/copia', { cookie: larissa, json: { copia_pin: copia } })
    assert.equal(r.status, 200)
    assert.equal(r.dados.chave.tem_copia, true)
    assert.equal((await chamar('GET', '/cripto/minhas-copias', { cookie: terceiro })).status, 404)
    const baixada = await chamar('GET', '/cripto/minhas-copias', { cookie: larissa })
    assert.equal(baixada.status, 200)
    assert.equal(baixada.dados.copias[0].copia_pin, copia)
    const [[aviso]] = await db.query("SELECT titulo FROM notificacao WHERE usuario_id = 2 AND tipo = 'seguranca_chat' ORDER BY id DESC LIMIT 1")
    assert.equal(aviso.titulo, 'Sua cópia de recuperação foi baixada')
    // a cópia não aparece para quem conversa com a pessoa
    const chaves = await chamar('GET', '/conversas/1/chaves', { cookie: diego })
    assert.equal(JSON.stringify(chaves.dados).includes(copia), false)
  })
})
