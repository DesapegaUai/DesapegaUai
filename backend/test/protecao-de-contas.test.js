// Proteção contra roubo de conta (29/11): sessões por aparelho, tempo real que cai junto com a sessão,
// confirmação com o Google para o que é importante, aviso de novo acesso, cookie copiado para outro aparelho
// e bloqueio temporário por comportamento suspeito. A autorização é sempre do servidor: ninguém lista nem
// encerra a sessão de outra pessoa.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { io as conectarSocket } from 'socket.io-client'

process.env.PERMITIR_LOGIN_TESTE = 'true'
// só neste teste: um ID do Google de mentira, para o teste não depender do GOOGLE_CLIENT_ID do .env de cada um
process.env.GOOGLE_CLIENT_ID = 'cliente-de-teste.apps.googleusercontent.com'
const { app } = await import('../src/app.js')
const { db } = await import('../src/config/db.js')
const { encerrarSocket, iniciarSocket } = await import('../src/socket.js')
const sessaoModel = await import('../src/models/sessaoModel.js')
const sessaoService = await import('../src/services/sessaoService.js')
const { REGRAS, anotarRecusa, conferirDenuncias } = await import('../src/services/comportamentoSuspeito.js')
const { resumoDoAparelho, trocouDeAparelho } = await import('../src/utils/aparelho.js')
const { gerarToken } = await import('../src/utils/token.js')

const servidor = await new Promise((pronto) => { const s = app.listen(0, '127.0.0.1', () => pronto(s)) })
iniciarSocket(servidor)
const origem = `http://127.0.0.1:${servidor.address().port}`
const base = `${origem}/api`
const sockets = []
const contasCriadas = []

const UA = {
  chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  chromeDesktopNoCelular: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  firefoxWindows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  safariIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  edgeWindows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  chromeIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
}

async function chamar(metodo, caminho, { cookie, json, ua } = {}) {
  const headers = {}
  if (cookie) headers.Cookie = cookie
  if (ua) headers['User-Agent'] = ua
  if (json !== undefined) headers['Content-Type'] = 'application/json'
  const r = await fetch(base + caminho, { method: metodo, headers, body: json !== undefined ? JSON.stringify(json) : undefined })
  const texto = await r.text()
  return { status: r.status, dados: texto ? JSON.parse(texto) : null, cookies: r.headers.getSetCookie() }
}

// login de teste (conta do seed); ua = o navegador que entra
async function entrarComo(id, { ua, aparelho } = {}) {
  const r = await chamar('POST', '/auth/teste', { json: { usuario_id: id }, ua, cookie: aparelho ? `aparelho=${aparelho}` : undefined })
  assert.equal(r.status, 200, JSON.stringify(r.dados))
  const token = r.cookies.find((c) => c.startsWith('token='))
  return token.split(';')[0]
}

// conta "de verdade" (não é do seed), criada só para o teste
async function criarConta(rotulo) {
  const marca = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  const [r] = await db.query('INSERT INTO usuario (google_id, nome, email) VALUES (?, ?, ?)', [`conta-protecao-${marca}`, `Conta ${rotulo}`, `protecao-${marca}@example.com`])
  contasCriadas.push(r.insertId)
  return r.insertId
}

// abre uma sessão como o login do Google faria (pela mesma função), com o navegador e o cookie do aparelho dados
async function abrirSessaoDe(usuarioId, { ua = UA.chromeAndroid, aparelho = null } = {}) {
  const gravados = {}
  const req = { headers: { 'user-agent': ua, ...(aparelho ? { cookie: `aparelho=${aparelho}` } : {}) } }
  const res = { cookie: (nome, valor) => { gravados[nome] = valor } }
  await sessaoService.abrirSessao(req, res, usuarioId)
  return { cookie: `token=${gravados.token}`, aparelho: gravados.aparelho }
}

const confirmacaoVencida = (usuarioId) => db.query("UPDATE sessao SET confirmada_em = NOW() - INTERVAL 1 HOUR WHERE usuario_id = ?", [usuarioId])
const avisos = async (usuarioId, tipo) => (await db.query('SELECT titulo, texto FROM notificacao WHERE usuario_id = ? AND tipo = ? ORDER BY id', [usuarioId, tipo]))[0]

async function abrirSocket(cookie, ua) {
  const socket = conectarSocket(origem, { path: '/api/socket.io', transports: ['websocket'], extraHeaders: { Cookie: cookie, ...(ua ? { 'User-Agent': ua } : {}) }, reconnection: false })
  sockets.push(socket)
  await new Promise((ok, falha) => { socket.once('connect', ok); socket.once('connect_error', falha) })
  return socket
}
const caiu = (socket) => new Promise((ok, falha) => {
  if (!socket.connected) return ok('já tinha caído')
  const tempo = setTimeout(() => falha(new Error('a conexão não caiu')), 4000)
  socket.once('disconnect', (motivo) => { clearTimeout(tempo); ok(motivo) })
})
const emitir = (socket, evento, dados) => new Promise((ok) => socket.timeout(3000).emit(evento, dados, (erro, resposta) => ok(erro ? { ok: false, erro: 'tempo' } : resposta)))

before(async () => {
  // as sessões de antes deste arquivo não atrapalham a contagem
  await db.query('UPDATE sessao SET encerrada_em = NOW() WHERE usuario_id IN (1, 2, 3) AND encerrada_em IS NULL')
})

after(async () => {
  for (const s of sockets) s.disconnect()
  if (contasCriadas.length) await db.query('DELETE FROM usuario WHERE id IN (?)', [contasCriadas])
  await db.query("DELETE FROM notificacao WHERE usuario_id IN (1, 2, 3) AND tipo IN ('novo_acesso', 'acesso_suspeito')")
  await encerrarSocket()
  servidor.closeAllConnections()
  await new Promise((fim) => servidor.close(fim))
  await db.end()
})

describe('Nome do aparelho e cookie em outro aparelho', () => {
  test('reconhece navegador e sistema sem guardar o User-Agent inteiro', () => {
    assert.equal(resumoDoAparelho(UA.chromeAndroid).nome, 'Chrome no Android')
    assert.equal(resumoDoAparelho(UA.firefoxWindows).nome, 'Firefox no Windows')
    assert.equal(resumoDoAparelho(UA.safariIphone).nome, 'Safari no iPhone')
    assert.equal(resumoDoAparelho(UA.edgeWindows).nome, 'Edge no Windows')
    assert.equal(resumoDoAparelho(UA.chromeIphone).nome, 'Chrome no iPhone')
    assert.equal(resumoDoAparelho('node').nome, 'Aparelho desconhecido')
    assert.equal(resumoDoAparelho(undefined).nome, 'Aparelho desconhecido')
  })

  test('só conta como outro aparelho quando mudam o navegador E o sistema', () => {
    assert.equal(trocouDeAparelho('Chrome no Android', UA.firefoxWindows), true, 'cookie do celular num Firefox no Windows')
    assert.equal(trocouDeAparelho('Chrome no Android', UA.chromeAndroid), false)
    assert.equal(trocouDeAparelho('Chrome no Android', UA.chromeDesktopNoCelular), false, '"versão para computador" no celular')
    assert.equal(trocouDeAparelho('Chrome no iPhone', UA.safariIphone), false, 'só o navegador mudou')
    assert.equal(trocouDeAparelho('Chrome no Android', 'node'), false, 'pedido sem navegador não derruba ninguém')
    assert.equal(trocouDeAparelho('Aparelho desconhecido', UA.firefoxWindows), false)
  })
})

describe('Login do Google conferido no servidor', () => {
  const certo = { sub: '123', iss: 'https://accounts.google.com', email: 'a@gmail.com', email_verified: true }
  test('e-mail não verificado, emissor que não é o Google ou sem sub: 401', () => {
    assert.deepEqual(sessaoService.validarDadosDoGoogle(certo), certo)
    assert.deepEqual(sessaoService.validarDadosDoGoogle({ ...certo, iss: 'accounts.google.com' }).iss, 'accounts.google.com')
    for (const ruim of [{ ...certo, email_verified: false }, { ...certo, email_verified: 'true' }, { ...certo, iss: 'https://outro.site' }, { ...certo, sub: '' }, { ...certo, email: '' }, null]) {
      assert.throws(() => sessaoService.validarDadosDoGoogle(ruim), (erro) => erro.status === 401, JSON.stringify(ruim))
    }
  })
})

describe('Sessões por aparelho', () => {
  test('cada login é um aparelho; a lista mostra os da própria conta, com este primeiro', async () => {
    const celular = await entrarComo(2, { ua: UA.chromeAndroid })
    const computador = await entrarComo(2, { ua: UA.firefoxWindows })
    const r = await chamar('GET', '/auth/sessoes', { cookie: computador, ua: UA.firefoxWindows })
    assert.equal(r.status, 200)
    assert.equal(r.dados.sessoes[0].atual, true)
    assert.equal(r.dados.sessoes[0].aparelho, 'Firefox no Windows')
    assert.ok(r.dados.sessoes.some((s) => s.aparelho === 'Chrome no Android' && !s.atual))
    assert.ok(r.dados.sessoes.every((s) => !('chave' in s) && !('aparelho_id' in s)), 'a chave da sessão nunca sai na API')
    // a outra conta não vê esses aparelhos
    const outra = await chamar('GET', '/auth/sessoes', { cookie: await entrarComo(1) })
    assert.ok(outra.dados.sessoes.every((s) => s.aparelho !== 'Firefox no Windows'))
    assert.equal((await chamar('GET', '/auth/sessoes', { cookie: celular, ua: UA.chromeAndroid })).status, 200)
    assert.equal((await chamar('GET', '/auth/sessoes')).status, 401)
  })

  test('sair encerra só este aparelho: a cópia do cookie para de valer e o outro aparelho continua', async () => {
    const celular = await entrarComo(2, { ua: UA.chromeAndroid })
    const computador = await entrarComo(2, { ua: UA.firefoxWindows })
    assert.equal((await chamar('POST', '/auth/logout', { cookie: celular, json: {}, ua: UA.chromeAndroid })).status, 204)
    assert.equal((await chamar('GET', '/perfil', { cookie: celular, ua: UA.chromeAndroid })).status, 401, 'o cookie de antes (e qualquer cópia) não entra mais')
    assert.equal((await chamar('GET', '/perfil', { cookie: computador, ua: UA.firefoxWindows })).status, 200)
  })

  test('encerrar um aparelho: só da própria conta (o de outra pessoa dá 404), e não o atual', async () => {
    const celular = await entrarComo(2, { ua: UA.chromeAndroid })
    const computador = await entrarComo(2, { ua: UA.firefoxWindows })
    const lista = (await chamar('GET', '/auth/sessoes', { cookie: computador, ua: UA.firefoxWindows })).dados.sessoes
    const atual = lista.find((s) => s.atual)
    const doCelular = lista.find((s) => !s.atual && s.aparelho === 'Chrome no Android')

    // outra conta tentando encerrar a sessão da Larissa pelo id
    const diego = await entrarComo(1)
    assert.equal((await chamar('DELETE', `/auth/sessoes/${doCelular.id}`, { cookie: diego })).status, 404)
    assert.equal((await chamar('GET', '/perfil', { cookie: celular, ua: UA.chromeAndroid })).status, 200, 'a sessão da Larissa continua')

    assert.equal((await chamar('DELETE', `/auth/sessoes/${atual.id}`, { cookie: computador, ua: UA.firefoxWindows })).status, 400)
    assert.equal((await chamar('DELETE', `/auth/sessoes/${doCelular.id}`, { cookie: computador, ua: UA.firefoxWindows })).status, 204)
    assert.equal((await chamar('GET', '/perfil', { cookie: celular, ua: UA.chromeAndroid })).status, 401)
    assert.equal((await chamar('DELETE', `/auth/sessoes/${doCelular.id}`, { cookie: computador, ua: UA.firefoxWindows })).status, 404, 'já encerrada')
  })

  test('encerrar todos os outros: este continua, os outros caem', async () => {
    const a = await entrarComo(3, { ua: UA.chromeAndroid })
    const b = await entrarComo(3, { ua: UA.safariIphone })
    const este = await entrarComo(3, { ua: UA.edgeWindows })
    const r = await chamar('DELETE', '/auth/sessoes', { cookie: este, ua: UA.edgeWindows })
    assert.equal(r.status, 200)
    assert.ok(r.dados.encerradas >= 2)
    assert.equal((await chamar('GET', '/perfil', { cookie: a, ua: UA.chromeAndroid })).status, 401)
    assert.equal((await chamar('GET', '/perfil', { cookie: b, ua: UA.safariIphone })).status, 401)
    assert.equal((await chamar('GET', '/perfil', { cookie: este, ua: UA.edgeWindows })).status, 200)
  })

  test('encerrar a sessão apaga a notificação no celular daquele aparelho', async () => {
    const usuarioId = await criarConta('push')
    const { cookie } = await abrirSessaoDe(usuarioId)
    const [[sessao]] = await db.query('SELECT id FROM sessao WHERE usuario_id = ? ORDER BY id DESC LIMIT 1', [usuarioId])
    await db.query("INSERT INTO inscricao_push (usuario_id, endpoint, endpoint_hash, p256dh, auth, sessao_id) VALUES (?, 'https://push.example/x', SHA2(CONCAT('x', ?), 256), 'p', 'a', ?)", [usuarioId, usuarioId, sessao.id])
    await sessaoService.encerrarSessoes(usuarioId, { id: sessao.id }, 'encerrada')
    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM inscricao_push WHERE usuario_id = ?', [usuarioId])
    assert.equal(total, 0)
    assert.equal((await chamar('GET', '/perfil', { cookie })).status, 401)
  })
})

describe('Chat em tempo real cai junto com a sessão', () => {
  test('sair da conta derruba a conexão aberta com aquele cookie', async () => {
    const cookie = await entrarComo(2)
    const socket = await abrirSocket(cookie)
    const queda = caiu(socket)
    await chamar('POST', '/auth/logout', { cookie, json: {} })
    assert.equal(await queda, 'io server disconnect')
  })

  test('encerrar o aparelho em outro aparelho derruba a conexão dele; a conexão deste continua', async () => {
    const roubado = await entrarComo(1, { ua: UA.chromeAndroid })
    const meu = await entrarComo(1, { ua: UA.edgeWindows })
    const socketRoubado = await abrirSocket(roubado, UA.chromeAndroid)
    const socketMeu = await abrirSocket(meu, UA.edgeWindows)
    const queda = caiu(socketRoubado)
    await chamar('DELETE', '/auth/sessoes', { cookie: meu, ua: UA.edgeWindows })
    assert.equal(await queda, 'io server disconnect')
    await new Promise((ok) => setTimeout(ok, 200))
    assert.equal(socketMeu.connected, true)
  })

  test('a sessão encerrada por fora (script da equipe) não consegue mais mandar mensagem', async () => {
    const cookie = await entrarComo(2)
    const socket = await abrirSocket(cookie)
    // encerrada direto no banco, sem avisar o servidor (como o npm run bloqueios, que roda em outro processo)
    await db.query("UPDATE sessao SET encerrada_em = NOW() WHERE usuario_id = 2 AND encerrada_em IS NULL")
    await new Promise((ok) => setTimeout(ok, 15_100)) // a conferência guardada vale 15 s
    const queda = caiu(socket)
    const r = await emitir(socket, 'enviar_mensagem', { conversa_id: 1, texto: 'Teste da proteção: não pode chegar' })
    assert.equal(r.ok, false)
    await queda
    const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM mensagem WHERE texto = 'Teste da proteção: não pode chegar'")
    assert.equal(total, 0)
  })

  test('cookie sem sessão não entra no tempo real como logado', async () => {
    const forjado = `token=${gerarToken(2, 0, 'b'.repeat(32))}`
    const socket = await abrirSocket(forjado)
    const r = await emitir(socket, 'enviar_mensagem', { conversa_id: 1, texto: 'Teste da proteção: forjado' })
    assert.equal(r.ok, false, 'visitante não tem o enviar_mensagem')
  })
})

describe('Cookie copiado para outro aparelho', () => {
  test('o login do celular usado num Firefox no Windows cai e a pessoa é avisada', async () => {
    const usuarioId = await criarConta('cookie copiado')
    const { cookie } = await abrirSessaoDe(usuarioId, { ua: UA.chromeAndroid })
    assert.equal((await chamar('GET', '/perfil', { cookie, ua: UA.chromeDesktopNoCelular })).status, 200, '"versão para computador" continua')
    assert.equal((await chamar('GET', '/perfil', { cookie, ua: UA.firefoxWindows })).status, 401)
    assert.equal((await chamar('GET', '/perfil', { cookie, ua: UA.chromeAndroid })).status, 401, 'a sessão caiu também no aparelho de origem')
    const [aviso] = await avisos(usuarioId, 'acesso_suspeito')
    assert.ok(aviso, 'aviso no sininho')
    assert.match(aviso.texto, /Chrome no Android.*Firefox no Windows/)
  })
})

describe('Aviso de novo acesso', () => {
  test('primeiro login da conta não avisa; aparelho novo avisa; o mesmo aparelho não avisa de novo', async () => {
    const usuarioId = await criarConta('novo acesso')
    const primeiro = await abrirSessaoDe(usuarioId, { ua: UA.chromeAndroid })
    assert.equal((await avisos(usuarioId, 'novo_acesso')).length, 0, 'primeira vez da conta')
    await abrirSessaoDe(usuarioId, { ua: UA.chromeAndroid, aparelho: primeiro.aparelho })
    assert.equal((await avisos(usuarioId, 'novo_acesso')).length, 0, 'o mesmo navegador')
    await abrirSessaoDe(usuarioId, { ua: UA.firefoxWindows })
    const lista = await avisos(usuarioId, 'novo_acesso')
    assert.equal(lista.length, 1)
    assert.equal(lista[0].titulo, 'Novo acesso à sua conta')
    assert.match(lista[0].texto, /^Firefox no Windows, .*Segurança da conta/)
  })
})

describe('Confirmação com o Google para o que é importante', () => {
  test('depois de 10 minutos, encerrar aparelhos pede a confirmação; confirmar libera', async () => {
    const outro = await entrarComo(3, { ua: UA.chromeAndroid })
    const este = await entrarComo(3, { ua: UA.edgeWindows })
    await confirmacaoVencida(3)
    const lista = (await chamar('GET', '/auth/sessoes', { cookie: este, ua: UA.edgeWindows })).dados.sessoes
    const doOutro = lista.find((s) => !s.atual)
    const pedido = await chamar('DELETE', `/auth/sessoes/${doOutro.id}`, { cookie: este, ua: UA.edgeWindows })
    assert.equal(pedido.status, 403)
    assert.equal(pedido.dados.codigo, 'CONFIRMACAO_NECESSARIA')
    assert.equal((await chamar('GET', '/perfil', { cookie: outro, ua: UA.chromeAndroid })).status, 200, 'nada foi encerrado')
    // sem a credencial do Google: 400; com a conta de exemplo, fora da produção, vale o { teste: true }
    assert.equal((await chamar('POST', '/auth/confirmar', { cookie: este, ua: UA.edgeWindows, json: {} })).status, 400)
    assert.equal((await chamar('POST', '/auth/confirmar', { cookie: este, ua: UA.edgeWindows, json: { teste: true } })).status, 204)
    assert.equal((await chamar('DELETE', `/auth/sessoes/${doOutro.id}`, { cookie: este, ua: UA.edgeWindows })).status, 204)
  })

  test('a confirmação vale só para a sessão que confirmou', async () => {
    const a = await entrarComo(1, { ua: UA.chromeAndroid })
    const b = await entrarComo(1, { ua: UA.edgeWindows })
    await confirmacaoVencida(1)
    assert.equal((await chamar('POST', '/auth/confirmar', { cookie: a, ua: UA.chromeAndroid, json: { teste: true } })).status, 204)
    assert.equal((await chamar('DELETE', '/auth/sessoes', { cookie: b, ua: UA.edgeWindows })).dados.codigo, 'CONFIRMACAO_NECESSARIA')
  })

  test('conta de verdade não confirma com { teste: true }: precisa do Google', async () => {
    const usuarioId = await criarConta('confirmação')
    const { cookie } = await abrirSessaoDe(usuarioId)
    const r = await chamar('POST', '/auth/confirmar', { cookie, ua: UA.chromeAndroid, json: { teste: true } })
    assert.ok([400, 503].includes(r.status), `${r.status}: sem credencial do Google não confirma`)
  })

  test('trocar o telefone pede a confirmação; mudar o nome ou mandar o mesmo telefone não', async () => {
    const cookie = await entrarComo(2, { ua: UA.chromeAndroid })
    const perfil = (await chamar('GET', '/perfil', { cookie, ua: UA.chromeAndroid })).dados
    await confirmacaoVencida(2)
    const mesmo = await chamar('PUT', '/perfil', { cookie, ua: UA.chromeAndroid, json: { nome: perfil.nome, telefone: perfil.telefone ?? '', bio: perfil.bio ?? '' } })
    assert.equal(mesmo.status, 200, JSON.stringify(mesmo.dados))
    const novo = perfil.telefone === '31988887777' ? '31977776666' : '31988887777'
    const troca = await chamar('PUT', '/perfil', { cookie, ua: UA.chromeAndroid, json: { telefone: novo } })
    assert.equal(troca.status, 403)
    assert.equal(troca.dados.codigo, 'CONFIRMACAO_NECESSARIA')
    assert.equal((await chamar('GET', '/perfil', { cookie, ua: UA.chromeAndroid })).dados.telefone, perfil.telefone, 'o telefone não mudou')
    await chamar('POST', '/auth/confirmar', { cookie, ua: UA.chromeAndroid, json: { teste: true } })
    assert.equal((await chamar('PUT', '/perfil', { cookie, ua: UA.chromeAndroid, json: { telefone: novo } })).status, 200)
    await chamar('PUT', '/perfil', { cookie, ua: UA.chromeAndroid, json: { telefone: perfil.telefone ?? '' } }) // volta como estava
  })

  test('excluir a conta pede a confirmação mesmo com o EXCLUIR', async () => {
    const usuarioId = await criarConta('excluir')
    const { cookie } = await abrirSessaoDe(usuarioId)
    await confirmacaoVencida(usuarioId)
    const r = await chamar('DELETE', '/perfil', { cookie, json: { confirmar: 'EXCLUIR' } })
    assert.equal(r.status, 403)
    assert.equal(r.dados.codigo, 'CONFIRMACAO_NECESSARIA')
    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM usuario WHERE id = ?', [usuarioId])
    assert.equal(total, 1, 'a conta continua')
  })
})

describe('Bloqueio temporário por comportamento suspeito', () => {
  test(`${REGRAS.recusas.quantas} recusas da moderação em pouco tempo bloqueiam: as sessões caem e o login mostra até quando`, async () => {
    const usuarioId = await criarConta('recusas')
    const { cookie } = await abrirSessaoDe(usuarioId)
    for (let i = 1; i < REGRAS.recusas.quantas; i++) assert.equal(await anotarRecusa(usuarioId), false)
    assert.equal((await chamar('GET', '/perfil', { cookie })).status, 200, 'ainda não bloqueou')
    assert.equal(await anotarRecusa(usuarioId), true)
    assert.equal((await chamar('GET', '/perfil', { cookie })).status, 401, 'a sessão caiu')
    await assert.rejects(abrirSessaoDe(usuarioId), (erro) => erro.status === 403 && erro.codigo === 'CONTA_BLOQUEADA' && /bloqueada até .* porque muitos textos/.test(erro.message))
    assert.equal(await sessaoService.desbloquearConta(usuarioId), true)
    const depois = await abrirSessaoDe(usuarioId)
    assert.equal((await chamar('GET', '/perfil', { cookie: depois.cookie })).status, 200, 'desbloqueada, entra de novo')
  })

  test('a recusa pela API conta (texto proibido na bio) e a conta de exemplo do seed fica de fora', async () => {
    const usuarioId = await criarConta('recusa pela api')
    const { cookie } = await abrirSessaoDe(usuarioId)
    const r = await chamar('PUT', '/perfil', { cookie, json: { bio: 'vendo arma de fogo e munição' } })
    assert.equal(r.status, 422)
    await new Promise((ok) => setTimeout(ok, 300)) // a anotação não segura a resposta
    const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM ocorrencia_suspeita WHERE usuario_id = ? AND tipo = 'recusa'", [usuarioId])
    assert.equal(total, 1)
    assert.equal(await anotarRecusa(3), false)
    const [[{ doSeed }]] = await db.query("SELECT COUNT(*) AS doSeed FROM ocorrencia_suspeita WHERE usuario_id = 3")
    assert.equal(doSeed, 0)
  })

  test(`${REGRAS.denuncias.pessoas} pessoas diferentes denunciando bloqueiam até a equipe revisar`, async () => {
    const denunciado = await criarConta('denunciada')
    const { cookie } = await abrirSessaoDe(denunciado)
    const denunciantes = [await criarConta('d1'), await criarConta('d2'), await criarConta('d3')]
    // contas novas não contam para o bloqueio automático (3 contas criadas na hora não bloqueiam ninguém)
    await db.query('INSERT INTO denuncia (conversa_id, denunciante_id, denunciado_id, motivo) VALUES (NULL, ?, ?, ?)', [denunciantes[0], denunciado, 'golpe'])
    assert.equal(await conferirDenuncias(denunciado), false)
    await db.query('DELETE FROM denuncia WHERE denunciado_id = ?', [denunciado])
    await db.query('UPDATE usuario SET criado_em = NOW() - INTERVAL 30 DAY WHERE id IN (?)', [denunciantes])
    for (const [i, quem] of denunciantes.entries()) {
      await db.query("INSERT INTO denuncia (conversa_id, denunciante_id, denunciado_id, motivo) VALUES (NULL, ?, ?, 'golpe')", [quem, denunciado])
      assert.equal(await conferirDenuncias(denunciado), i === denunciantes.length - 1, `denúncia ${i + 1}`)
    }
    assert.equal((await chamar('GET', '/perfil', { cookie })).status, 401)
    await assert.rejects(abrirSessaoDe(denunciado), (erro) => erro.codigo === 'CONTA_BLOQUEADA')
  })
})
