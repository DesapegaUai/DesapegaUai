// Revisão final (30/11): o que a conferência do sistema inteiro achou e foi corrigido.
// - muitas edições de anúncio ao mesmo tempo travavam a API inteira (cada uma segurava uma conexão do banco
//   e pedia outra);
// - o aparelho da notificação aceitava qualquer endereço, e sem limite de aparelhos por conta;
// - o limite de mensagens do tempo real era por conexão: várias conexões mandavam muito mais;
// - a mensagem programada saía mesmo com a conta bloqueada;
// - o aviso do 503 ("tente de novo") chegava como "Erro interno no servidor.".
import assert from 'node:assert/strict'
import { createECDH, randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'
import { io as conectarSocket } from 'socket.io-client'
import webpush from 'web-push'

const chaves = webpush.generateVAPIDKeys() // chaves de push só para o teste
process.env.VAPID_PUBLIC_KEY = chaves.publicKey
process.env.VAPID_PRIVATE_KEY = chaves.privateKey
process.env.PERMITIR_LOGIN_TESTE = 'true'
process.env.GOOGLE_CLIENT_ID = '' // sem o login do Google: a API avisa com 503
const enviados = []
webpush.sendNotification = async (inscricao) => { enviados.push(inscricao.endpoint) }

const { app } = await import('../src/app.js')
const { db } = await import('../src/config/db.js')
const { encerrarSocket, iniciarSocket } = await import('../src/socket.js')
const { processarVencidas } = await import('../src/services/mensagemProgramadaService.js')
const { ehServicoDePush, MAXIMO_DE_APARELHOS } = await import('../src/utils/push.js')

const servidor = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)) })
iniciarSocket(servidor)
const origem = `http://127.0.0.1:${servidor.address().port}`
const base = `${origem}/api`
const sockets = []
let diego, larissa

async function chamar(metodo, caminho, { cookie, json } = {}) {
  const headers = cookie ? { Cookie: cookie } : {}
  if (json !== undefined) headers['Content-Type'] = 'application/json'
  const r = await fetch(base + caminho, { method: metodo, headers, body: json !== undefined ? JSON.stringify(json) : undefined })
  const texto = await r.text()
  let dados = texto
  try { dados = texto ? JSON.parse(texto) : null } catch { /* não é JSON */ }
  return { status: r.status, dados }
}
const entrar = async (id) => (await fetch(`${base}/auth/teste`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario_id: id }) })).headers.getSetCookie()[0].split(';')[0]
const conectar = (cookie) => new Promise((ok, falha) => {
  const s = conectarSocket(origem, { path: '/api/socket.io', transports: ['websocket'], extraHeaders: { Cookie: cookie }, reconnection: false })
  sockets.push(s)
  s.on('connect', () => ok(s))
  s.on('connect_error', falha)
})
const chavesDoAparelho = () => ({ p256dh: createECDH('prime256v1').generateKeys().toString('base64url'), auth: randomBytes(16).toString('base64url') })

before(async () => {
  diego = await entrar(1)
  larissa = await entrar(2)
})

after(async () => {
  for (const s of sockets) s.disconnect()
  await db.query('DELETE FROM inscricao_push WHERE usuario_id IN (1, 2)')
  await db.query("DELETE FROM mensagem WHERE conversa_id = 1 AND texto LIKE 'Revisão final%'")
  await db.query("DELETE FROM mensagem_programada WHERE texto LIKE 'Revisão final%'")
  await db.query('UPDATE usuario SET bloqueado_ate = NULL, motivo_bloqueio = NULL WHERE id = 2')
  await encerrarSocket()
  servidor.closeAllConnections()
  servidor.close()
  await db.end()
})

describe('Muitas edições ao mesmo tempo', () => {
  test('30 edições de anúncio juntas terminam todas e a API continua respondendo', async () => {
    const meus = (await chamar('GET', '/meus-anuncios', { cookie: diego })).dados.filter((a) => a.status === 'ativo')
    assert.ok(meus.length > 0, 'o Diego tem anúncios ativos (rodou o npm run banco?)')
    const antes = new Map(await Promise.all(meus.map(async (a) => [a.id, (await chamar('GET', `/anuncios/${a.id}`, { cookie: diego })).dados.localizacao])))

    // antes da correção, as 10 conexões do banco ficavam presas e nenhum pedido voltava
    const prazo = AbortSignal.timeout(15_000)
    const respostas = await Promise.all(Array.from({ length: 30 }, (_, i) => fetch(`${base}/anuncios/${meus[i % meus.length].id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: diego },
      body: JSON.stringify({ localizacao: `Perto da praça ${i}` }),
      signal: prazo,
    }).then((r) => r.status)))
    assert.deepEqual([...new Set(respostas)], [200])
    assert.equal((await fetch(`${base}/saude`, { signal: AbortSignal.timeout(5_000) })).status, 200)

    // volta os anúncios de exemplo como estavam
    for (const [id, localizacao] of antes) await chamar('PUT', `/anuncios/${id}`, { cookie: diego, json: { localizacao: localizacao ?? '' } })
  })
})

describe('Aparelhos da notificação', () => {
  test('só vale o endereço dos serviços de notificação dos navegadores', () => {
    for (const endereco of [
      'https://fcm.googleapis.com/fcm/send/abc', // Chrome
      'https://updates.push.services.mozilla.com/wpush/v2/abc', // Firefox
      'https://wns2-bn3p.notify.windows.com/w/?token=abc', // Edge
      'https://web.push.apple.com/abc', // Safari
    ]) assert.equal(ehServicoDePush(endereco), true, endereco)
    for (const endereco of [
      'https://127.0.0.1:8443/interno', 'https://localhost/x', 'https://exemplo.com/push', 'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com.exemplo.com/x', 'https://fcm.googleapis.com:8443/x', 'https://fcm.googleapis.com@exemplo.com/x',
      'https://exemplo.com/?fcm.googleapis.com', 'https://notify.windows.com.exemplo.com/x', 'nada', '', null,
    ]) assert.equal(ehServicoDePush(endereco), false, String(endereco))
  })

  test('a API recusa aparelho com outro endereço e não manda nada para ele', async () => {
    for (const endpoint of ['https://127.0.0.1:8443/interno', 'https://exemplo.com/push', 'https://fcm.googleapis.com.exemplo.com/x']) {
      const r = await chamar('POST', '/notificacoes/push', { cookie: larissa, json: { endpoint, keys: chavesDoAparelho() } })
      assert.equal(r.status, 400, endpoint)
    }
    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM inscricao_push WHERE usuario_id = 2')
    assert.equal(total, 0)
  })

  test(`cada conta fica com no máximo ${MAXIMO_DE_APARELHOS} aparelhos: os mais antigos saem`, async () => {
    for (let i = 1; i <= MAXIMO_DE_APARELHOS + 3; i += 1) {
      const r = await chamar('POST', '/notificacoes/push', { cookie: larissa, json: { endpoint: `https://fcm.googleapis.com/fcm/send/aparelho-${i}`, keys: chavesDoAparelho() } })
      assert.equal(r.status, 201)
    }
    const [linhas] = await db.query('SELECT endpoint FROM inscricao_push WHERE usuario_id = 2 ORDER BY id')
    assert.equal(linhas.length, MAXIMO_DE_APARELHOS)
    assert.equal(linhas[0].endpoint, 'https://fcm.googleapis.com/fcm/send/aparelho-4', 'os 3 primeiros saíram')
    assert.equal((await chamar('GET', '/notificacoes/preferencias', { cookie: larissa })).dados.push.aparelhos, MAXIMO_DE_APARELHOS)
  })

  test('endereço que já estava no banco e não é de um serviço de notificação não recebe pedido e sai', async () => {
    await db.query(
      "INSERT INTO inscricao_push (usuario_id, endpoint, endpoint_hash, p256dh, auth) VALUES (2, 'https://exemplo.com/antigo', SHA2('https://exemplo.com/antigo', 256), 'p', 'a')",
    )
    enviados.length = 0
    const r = await chamar('POST', '/conversas/1/mensagens', { cookie: diego, json: { texto: 'Revisão final: aviso no aparelho' } })
    assert.equal(r.status, 201)
    for (let i = 0; i < 40 && enviados.length < MAXIMO_DE_APARELHOS; i += 1) await new Promise((ok) => setTimeout(ok, 50))
    assert.equal(enviados.length, MAXIMO_DE_APARELHOS, 'os aparelhos de verdade recebem')
    assert.ok(!enviados.includes('https://exemplo.com/antigo'))
    const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM inscricao_push WHERE endpoint = 'https://exemplo.com/antigo'")
    assert.equal(total, 0)
  })
})

describe('Chat em tempo real', () => {
  test('o limite de 20 mensagens a cada 10 segundos vale por pessoa, somando as conexões', async () => {
    const conexoes = await Promise.all([conectar(larissa), conectar(larissa), conectar(larissa)])
    const respostas = await Promise.all(conexoes.flatMap((s, i) => Array.from({ length: 10 }, (_, j) => new Promise((ok) => {
      s.emit('enviar_mensagem', { conversa_id: 1, texto: `Revisão final ${i}-${j}` }, ok)
    }))))
    assert.equal(respostas.filter((r) => r.ok).length, 20)
    const recusadas = respostas.filter((r) => !r.ok)
    assert.equal(recusadas.length, 10)
    assert.match(recusadas[0].erro, /Muitas mensagens/)
    const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM mensagem WHERE conversa_id = 1 AND texto LIKE 'Revisão final _-_'")
    assert.equal(total, 20)
  })

  test('mensagem programada de conta bloqueada não é enviada', async () => {
    const quando = new Date(Date.now() + 5 * 60 * 1000).toISOString()
    const programada = (await chamar('POST', '/conversas/1/programadas', { cookie: larissa, json: { texto: 'Revisão final: programada antes do bloqueio', enviar_em: quando } })).dados.programada
    assert.ok(programada?.id)
    // a conta é bloqueada (como na regra das denúncias) e o horário chega
    await db.query("UPDATE usuario SET bloqueado_ate = NOW() + INTERVAL 1 DAY, motivo_bloqueio = 'teste' WHERE id = 2")
    await db.query('UPDATE mensagem_programada SET enviar_em = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE id = ?', [programada.id])
    await processarVencidas()
    const [[{ enviadas }]] = await db.query("SELECT COUNT(*) AS enviadas FROM mensagem WHERE texto = 'Revisão final: programada antes do bloqueio'")
    assert.equal(enviadas, 0)
    const [[{ naFila }]] = await db.query('SELECT COUNT(*) AS naFila FROM mensagem_programada WHERE id = ?', [programada.id])
    assert.equal(naFila, 0, 'sai da fila: não vai ser enviada depois, fora de hora')

    // sem bloqueio, a programada sai normalmente
    await db.query('UPDATE usuario SET bloqueado_ate = NULL, motivo_bloqueio = NULL WHERE id = 2')
    larissa = await entrar(2)
    const outra = (await chamar('POST', '/conversas/1/programadas', { cookie: larissa, json: { texto: 'Revisão final: programada normal', enviar_em: quando } })).dados.programada
    await db.query('UPDATE mensagem_programada SET enviar_em = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE id = ?', [outra.id])
    await processarVencidas()
    const [[{ saiu }]] = await db.query("SELECT COUNT(*) AS saiu FROM mensagem WHERE texto = 'Revisão final: programada normal'")
    assert.equal(saiu, 1)
  })
})

describe('Perfil', () => {
  test('a conversa excluída sai do total de conversas do perfil, como sai da lista', async () => {
    const teste = await entrar(3)
    const anuncio = (await chamar('GET', '/meus-anuncios', { cookie: diego })).dados.find((a) => a.status === 'ativo')
    const antes = (await chamar('GET', '/perfil', { cookie: teste })).dados.total_conversas
    const conversa = (await chamar('POST', '/conversas', { cookie: teste, json: { anuncio_id: anuncio.id } })).dados.conversa
    assert.equal((await chamar('GET', '/perfil', { cookie: teste })).dados.total_conversas, antes + 1)

    assert.equal((await chamar('DELETE', `/conversas/${conversa.id}`, { cookie: teste })).status, 204)
    assert.equal((await chamar('GET', '/conversas', { cookie: teste })).dados.total, antes)
    assert.equal((await chamar('GET', '/perfil', { cookie: teste })).dados.total_conversas, antes, 'o perfil mostra o mesmo número da lista')
    // para a outra pessoa a conversa continua
    assert.ok((await chamar('GET', '/conversas', { cookie: diego })).dados.itens.some((c) => c.id === conversa.id))
    await db.query('DELETE FROM conversa WHERE id = ?', [conversa.id])
  })
})

describe('Avisos de erro', () => {
  test('o aviso do 503 chega escrito para a pessoa', async () => {
    const erroOriginal = console.error
    console.error = () => {}
    try {
      const r = await chamar('POST', '/auth/google', { json: { credential: 'qualquer' } })
      assert.equal(r.status, 503)
      assert.match(r.dados.erro, /Login com Google não configurado/)
      assert.equal(r.dados.codigo, 'SERVICO_INDISPONIVEL')
    } finally {
      console.error = erroOriginal
    }
  })
})
