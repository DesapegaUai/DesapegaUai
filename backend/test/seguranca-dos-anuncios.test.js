// Segurança dos anúncios pela API (29/11): declaração de posse, descrição obrigatória, links, golpe e proibidos,
// anúncio duplicado, excesso, foto repetida, análise de risco com a verificação de posse (código + foto de
// evidência), fotos de anúncio fora do ar só para a dona e denúncia de perfil com as categorias novas.
// As regras automáticas de risco valem para contas de verdade; as contas de exemplo do seed ficam de fora,
// então aqui as contas são criadas no banco e entram pela mesma função do login do Google (abrirSessao).
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import http from 'node:http'
import { after, before, describe, test } from 'node:test'
import sharp from 'sharp'

process.env.PERMITIR_LOGIN_TESTE = 'true'
const { app } = await import('../src/app.js')
const { db } = await import('../src/config/db.js')
const sessaoService = await import('../src/services/sessaoService.js')
const { LIMITES } = await import('../src/services/analiseDeRisco.js')
const { caminhoDaVerificacao } = await import('../src/utils/fotos.js')

const servidor = await new Promise((pronto) => { const s = app.listen(0, '127.0.0.1', () => pronto(s)) })
const origem = `http://127.0.0.1:${servidor.address().port}`
const base = `${origem}/api`
const contas = []
const anunciosDoSeed = []

async function chamar(metodo, caminho, { cookie, json, form } = {}) {
  const headers = {}
  if (cookie) headers.Cookie = cookie
  if (json !== undefined) headers['Content-Type'] = 'application/json'
  const r = await fetch(caminho.startsWith('http') ? caminho : base + caminho, { method: metodo, headers, body: json !== undefined ? JSON.stringify(json) : form })
  const texto = await r.text()
  let dados = null
  try { dados = texto ? JSON.parse(texto) : null } catch { dados = texto }
  return { status: r.status, dados }
}

// GET cru: o fetch (e o navegador) normalizam // e /./ antes de mandar; quem ataca manda o caminho como quiser
function pedirSemNormalizar(caminho, cookie) {
  return new Promise((ok, falha) => {
    const pedido = http.request({ host: '127.0.0.1', port: servidor.address().port, path: caminho, method: 'GET', headers: cookie ? { Cookie: cookie } : {} }, (resposta) => {
      resposta.resume()
      ok(resposta.statusCode)
    })
    pedido.on('error', falha)
    pedido.end()
  })
}

async function contaDeVerdade(rotulo) {
  const marca = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  const [r] = await db.query('INSERT INTO usuario (google_id, nome, email) VALUES (?, ?, ?)', [`conta-anuncios-${marca}`, `Conta ${rotulo}`, `anuncios-${marca}@example.com`])
  contas.push(r.insertId)
  const gravados = {}
  await sessaoService.abrirSessao({ headers: {} }, { cookie: (nome, valor) => { gravados[nome] = valor } }, r.insertId)
  return { id: r.insertId, cookie: `token=${gravados.token}` }
}

async function entrarNoSeed(id) {
  const r = await fetch(`${base}/auth/teste`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario_id: id }) })
  return r.headers.getSetCookie().find((c) => c.startsWith('token=')).split(';')[0]
}

// fotos com "conteúdo" (formas), para terem impressão digital; cada desenho dá uma foto diferente
const figura = (desenho) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">${desenho}</svg>`)).jpeg({ quality: 85 }).toBuffer()
const RODAS = '<rect width="640" height="480" fill="#e8efe3"/><circle cx="180" cy="300" r="110" fill="none" stroke="#16281c" stroke-width="18"/><circle cx="470" cy="300" r="110" fill="none" stroke="#16281c" stroke-width="18"/><path d="M180 300 L300 160 L470 300 Z" fill="none" stroke="#3e8b22" stroke-width="16"/>'
const SOFA = '<rect width="640" height="480" fill="#fdf6e3"/><rect x="80" y="200" width="480" height="160" rx="30" fill="#8a4b2a"/><rect x="60" y="160" width="90" height="200" rx="25" fill="#6b3a20"/>'
const COM_CODIGO = '<rect width="640" height="480" fill="#ffffff"/><rect x="60" y="80" width="300" height="300" fill="#2b4c7e"/><text x="400" y="250" font-size="60" fill="#000">DU-1234</text>'
// figura só do teste de acrescentar foto (nenhum outro teste publica): uma mesa
const MESA = '<rect width="640" height="480" fill="#f4efe6"/><rect x="90" y="150" width="460" height="40" fill="#5a3d24"/><rect x="120" y="190" width="30" height="220" fill="#5a3d24"/><rect x="490" y="190" width="30" height="220" fill="#5a3d24"/><circle cx="320" cy="110" r="40" fill="#c94f2c"/>'
const LISA = () => sharp({ create: { width: 500, height: 400, channels: 3, background: '#3e8b22' } }).jpeg().toBuffer()

function formulario(campos, fotos) {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.append(k, String(v))
  for (const foto of fotos) f.append('fotos', new Blob([foto], { type: 'image/jpeg' }), 'foto.jpg')
  return f
}
const CAMPOS = {
  preco: '480', categoria_id: '1', subcategoria_id: '1', bairro_id: '1', condicao: 'usado', forma_entrega: 'retirada',
  descricao: 'Em bom estado, conferido antes de anunciar.', declaracao_posse: 'true',
}
const publicar = (cookie, campos, fotos) => chamar('POST', '/anuncios', { cookie, form: formulario({ ...CAMPOS, ...campos }, fotos) })

let diego
before(async () => {
  diego = await entrarNoSeed(1)
})

after(async () => {
  for (const id of anunciosDoSeed) await chamar('DELETE', `/anuncios/${id}`, { cookie: diego })
  if (contas.length) {
    const [anuncios] = await db.query('SELECT id FROM anuncio WHERE usuario_id IN (?)', [contas])
    for (const { id } of anuncios) await db.query('DELETE FROM anuncio WHERE id = ?', [id])
    await db.query('DELETE FROM usuario WHERE id IN (?)', [contas])
  }
  servidor.closeAllConnections()
  await new Promise((fim) => servidor.close(fim))
  await db.end()
})

describe('Antes de publicar', () => {
  test('sem a declaração de posse: 400 DECLARACAO_NECESSARIA; o rascunho não precisa', async () => {
    const conta = await contaDeVerdade('declaração')
    const sem = await publicar(conta.cookie, { titulo: 'Mesa sem declaração', declaracao_posse: '' }, [await LISA()])
    assert.equal(sem.status, 400)
    assert.equal(sem.dados.codigo, 'DECLARACAO_NECESSARIA')
    assert.deepEqual(sem.dados.campos, ['declaracao_posse'])
    const rascunho = await chamar('POST', '/anuncios', { cookie: conta.cookie, form: formulario({ titulo: 'Mesa em rascunho', status: 'rascunho' }, []) })
    assert.equal(rascunho.status, 201, JSON.stringify(rascunho.dados))
    // publicar o rascunho também pede a declaração
    const id = rascunho.dados.id
    await chamar('PUT', `/anuncios/${id}`, { cookie: conta.cookie, json: { ...CAMPOS, titulo: 'Mesa em rascunho', declaracao_posse: undefined } })
    await chamar('POST', `/anuncios/${id}/fotos`, { cookie: conta.cookie, form: formulario({}, [await LISA()]) })
    const semDeclarar = await chamar('PATCH', `/anuncios/${id}/status`, { cookie: conta.cookie, json: { status: 'ativo' } })
    assert.equal(semDeclarar.dados.codigo, 'DECLARACAO_NECESSARIA')
    const declarando = await chamar('PATCH', `/anuncios/${id}/status`, { cookie: conta.cookie, json: { status: 'ativo', declaracao_posse: true } })
    assert.equal(declarando.status, 200, JSON.stringify(declarando.dados))
    const [[{ declarou }]] = await db.query('SELECT declarou_posse_em IS NOT NULL AS declarou FROM anuncio WHERE id = ?', [id])
    assert.equal(declarou, 1, 'a data da declaração fica gravada')
  })

  test('descrição obrigatória (10 letras), sem links, sem golpe e sem produto proibido', async () => {
    const conta = await contaDeVerdade('regras de texto')
    const foto = await LISA()
    const curta = await publicar(conta.cookie, { titulo: 'Cadeira', descricao: 'Boa' }, [foto])
    assert.equal(curta.status, 400)
    assert.ok(JSON.stringify(curta.dados).includes('descricao'))
    const link = await publicar(conta.cookie, { titulo: 'Cadeira gamer', descricao: 'Mais fotos em www.minhaloja.com/cadeira' }, [foto])
    assert.equal(link.status, 422)
    assert.equal(link.dados.codigo, 'LINK_NAO_PERMITIDO')
    const golpe = await publicar(conta.cookie, { titulo: 'Cadeira gamer', descricao: 'Pagamento adiantado via pix para reservar.' }, [foto])
    assert.equal(golpe.status, 422)
    assert.equal(golpe.dados.codigo, 'CONTEUDO_PROIBIDO')
    const vape = await publicar(conta.cookie, { titulo: 'Vape ignite novo', descricao: 'Lacrado, nunca usado, sabor menta.' }, [foto])
    assert.equal(vape.status, 422)
    assert.match(vape.dados.erro, /cigarro eletrônico/)
  })

  test('anúncio igual (mesmo título e categoria) da mesma pessoa: 409; a conta do seed fica de fora', async () => {
    const conta = await contaDeVerdade('duplicado')
    const primeiro = await publicar(conta.cookie, { titulo: 'Cadeira de escritório azul' }, [await LISA()])
    assert.equal(primeiro.status, 201, JSON.stringify(primeiro.dados))
    const igual = await publicar(conta.cookie, { titulo: 'cadeira de ESCRITÓRIO azul!' }, [await LISA()])
    assert.equal(igual.status, 409)
    assert.equal(igual.dados.codigo, 'ANUNCIO_DUPLICADO')
    assert.match(igual.dados.erro, /Cadeira de escritório azul/)
    for (let i = 0; i < 2; i++) {
      const doSeed = await publicar(diego, { titulo: 'Anúncio repetido do seed' }, [await LISA()])
      assert.equal(doSeed.status, 201)
      anunciosDoSeed.push(doSeed.dados.id)
    }
  })

  test(`excesso: com ${LIMITES.porHora} anúncios na última hora, o próximo é 429 e vira ocorrência suspeita`, async () => {
    const conta = await contaDeVerdade('excesso')
    for (let i = 0; i < LIMITES.porHora; i++) {
      await db.query(
        "INSERT INTO anuncio (usuario_id, categoria_id, subcategoria_id, bairro_id, titulo, descricao, preco, condicao, forma_entrega, status, data_publicacao) VALUES (?, 1, 1, 1, ?, 'Descrição de teste.', 10, 'usado', 'retirada', 'ativo', NOW())",
        [conta.id, `Anúncio do excesso ${i}`],
      )
    }
    const r = await publicar(conta.cookie, { titulo: 'Mais um anúncio' }, [await LISA()])
    assert.equal(r.status, 429)
    assert.equal(r.dados.codigo, 'MUITOS_ANUNCIOS')
    const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM ocorrencia_suspeita WHERE usuario_id = ? AND tipo = 'excesso'", [conta.id])
    assert.equal(total, 1)
  })

  test('duas fotos iguais no mesmo anúncio: 400 FOTO_REPETIDA (também ao acrescentar)', async () => {
    const conta = await contaDeVerdade('fotos iguais')
    const foto = await figura(SOFA)
    const r = await publicar(conta.cookie, { titulo: 'Sofá com fotos iguais' }, [foto, foto])
    assert.equal(r.status, 400)
    assert.equal(r.dados.codigo, 'FOTO_REPETIDA')
    const ok = await publicar(conta.cookie, { titulo: 'Sofá com uma foto' }, [foto])
    assert.equal(ok.status, 201)
    const mais = await chamar('POST', `/anuncios/${ok.dados.id}/fotos`, { cookie: conta.cookie, form: formulario({}, [foto]) })
    assert.equal(mais.dados.codigo, 'FOTO_REPETIDA')
  })
})

describe('Análise de risco e verificação de posse', () => {
  let dona, copiadora, original, suspeito

  test('a foto de outra pessoa: o anúncio não vai ao ar, fica "verificacao" e recebe um código', async () => {
    dona = await contaDeVerdade('dona da foto')
    copiadora = await contaDeVerdade('copiou a foto')
    const foto = await figura(RODAS)
    original = (await publicar(dona.cookie, { titulo: 'Bicicleta da dona', subcategoria_id: '1' }, [foto])).dados
    assert.equal(original.status, 'ativo')
    const r = await publicar(copiadora.cookie, { titulo: 'Bicicleta barata' }, [await sharp(foto).resize(320).jpeg({ quality: 60 }).toBuffer()])
    assert.equal(r.status, 201, JSON.stringify(r.dados))
    suspeito = r.dados
    assert.equal(suspeito.status, 'verificacao')
    assert.match(suspeito.verificacao.codigo, /^DU-\d{4}$/)
    assert.deepEqual(suspeito.verificacao.sinais, ['foto_repetida'])
    assert.match(suspeito.verificacao.motivos[0], /igual à de um anúncio de outra pessoa/)
  })

  test('esperando a verificação: para os outros o anúncio e as fotos não existem; a dona vê tudo', async () => {
    assert.equal((await chamar('GET', `/anuncios/${suspeito.id}`)).status, 404)
    assert.equal((await chamar('GET', `/anuncios/${suspeito.id}`, { cookie: dona.cookie })).status, 404)
    const dela = await chamar('GET', `/anuncios/${suspeito.id}`, { cookie: copiadora.cookie })
    assert.equal(dela.status, 200)
    assert.equal(dela.dados.verificacao.codigo, suspeito.verificacao.codigo)
    const foto = origem + suspeito.fotos[0].pequena
    assert.equal((await chamar('GET', foto)).status, 404, 'a foto não abre para quem não é a dona')
    assert.equal((await chamar('GET', foto, { cookie: dona.cookie })).status, 404)
    const daDona = await fetch(foto, { headers: { Cookie: copiadora.cookie } })
    assert.equal(daDona.status, 200)
    assert.match(daDona.headers.get('cache-control'), /no-store/)
    // nem mudar o status, nem favoritar, nem conversar
    assert.equal((await chamar('PATCH', `/anuncios/${suspeito.id}/status`, { cookie: copiadora.cookie, json: { status: 'reservado' } })).dados.codigo, 'VERIFICACAO_PENDENTE')
    assert.equal((await chamar('POST', `/favoritos/${suspeito.id}`, { cookie: dona.cookie })).status, 404)
    assert.ok([400, 404, 409].includes((await chamar('POST', '/conversas', { cookie: dona.cookie, json: { anuncio_id: suspeito.id } })).status))
    // o código só para a dona
    assert.equal((await chamar('GET', `/anuncios/${suspeito.id}/verificacao`, { cookie: dona.cookie })).status, 403)
    assert.equal((await chamar('GET', `/anuncios/${suspeito.id}/verificacao`, { cookie: copiadora.cookie })).dados.verificacao.codigo, suspeito.verificacao.codigo)
  })

  test('a foto da verificação tem de ser nova: a do anúncio (ou de outro) é recusada; só a dona envia', async () => {
    const daListagem = await chamar('POST', `/anuncios/${suspeito.id}/verificacao`, { cookie: copiadora.cookie, form: (() => { const f = new FormData(); return f })() })
    assert.equal(daListagem.status, 400, 'sem foto')
    const repetida = new FormData()
    repetida.append('foto', new Blob([await figura(RODAS)], { type: 'image/jpeg' }), 'f.jpg')
    const r = await chamar('POST', `/anuncios/${suspeito.id}/verificacao`, { cookie: copiadora.cookie, form: repetida })
    assert.equal(r.status, 400)
    assert.equal(r.dados.codigo, 'FOTO_REPETIDA')
    const deOutra = new FormData()
    deOutra.append('foto', new Blob([await figura(COM_CODIGO)], { type: 'image/jpeg' }), 'f.jpg')
    assert.equal((await chamar('POST', `/anuncios/${suspeito.id}/verificacao`, { cookie: dona.cookie, form: deOutra })).status, 403)
  })

  test('com a foto nova, a evidência fica na pasta privada e o anúncio vai ao ar', async () => {
    const nova = new FormData()
    nova.append('foto', new Blob([await figura(COM_CODIGO)], { type: 'image/jpeg' }), 'f.jpg')
    const r = await chamar('POST', `/anuncios/${suspeito.id}/verificacao`, { cookie: copiadora.cookie, form: nova })
    assert.equal(r.status, 200, JSON.stringify(r.dados))
    assert.equal(r.dados.status, 'ativo')
    const [[analise]] = await db.query('SELECT situacao, evidencia FROM analise_risco WHERE anuncio_id = ?', [suspeito.id])
    assert.equal(analise.situacao, 'enviada')
    await access(caminhoDaVerificacao(suspeito.id, analise.evidencia)) // o arquivo existe
    const [[{ verificada }]] = await db.query('SELECT posse_verificada_em IS NOT NULL AS verificada FROM anuncio WHERE id = ?', [suspeito.id])
    assert.equal(verificada, 1)
    assert.equal((await chamar('GET', `/anuncios/${suspeito.id}`)).status, 200, 'agora todo mundo vê')
    assert.equal((await chamar('GET', origem + suspeito.fotos[0].pequena)).status, 200)
    assert.equal((await chamar('GET', `/anuncios/${suspeito.id}/verificacao`, { cookie: copiadora.cookie })).dados.verificacao, null)
  })

  test('excluir o anúncio apaga a foto de evidência', async () => {
    const [[analise]] = await db.query('SELECT evidencia FROM analise_risco WHERE anuncio_id = ?', [suspeito.id])
    assert.equal((await chamar('DELETE', `/anuncios/${suspeito.id}`, { cookie: copiadora.cookie })).status, 204)
    await assert.rejects(access(caminhoDaVerificacao(suspeito.id, analise.evidencia)))
  })

  test('publicou limpo e depois acrescentou a foto de outra pessoa: volta para a verificação', async () => {
    const conta = await contaDeVerdade('acrescentou foto copiada')
    const limpo = (await publicar(conta.cookie, { titulo: 'Mesa de jantar' }, [await figura(MESA)])).dados
    assert.equal(limpo.status, 'ativo')
    const copiada = await chamar('POST', `/anuncios/${limpo.id}/fotos`, { cookie: conta.cookie, form: formulario({}, [await figura(RODAS)]) })
    assert.equal(copiada.status, 200, JSON.stringify(copiada.dados))
    assert.equal(copiada.dados.status, 'verificacao')
    assert.deepEqual(copiada.dados.verificacao.sinais, ['foto_repetida'])
    assert.equal((await chamar('GET', `/anuncios/${limpo.id}`)).status, 404, 'saiu do ar')
  })

  test('preço muito abaixo dos parecidos da região também pede a verificação', async () => {
    for (let i = 1; i <= 4; i++) {
      const r = await publicar(diego, { titulo: `Bicicleta aro 29 revisada ${i}`, preco: String(900 + i * 50), categoria_id: '4', subcategoria_id: '15' }, [await LISA()])
      assert.equal(r.status, 201, JSON.stringify(r.dados))
      anunciosDoSeed.push(r.dados.id)
    }
    const conta = await contaDeVerdade('preço baixo')
    const r = await publicar(conta.cookie, { titulo: 'Bicicleta aro 29', preco: '100', categoria_id: '4', subcategoria_id: '15' }, [await LISA()])
    assert.equal(r.status, 201, JSON.stringify(r.dados))
    assert.equal(r.dados.status, 'verificacao')
    assert.deepEqual(r.dados.verificacao.sinais, ['preco_muito_baixo'])
    const normal = await publicar(conta.cookie, { titulo: 'Bicicleta aro 26', preco: '850', categoria_id: '4', subcategoria_id: '15' }, [await LISA()])
    assert.equal(normal.dados.status, 'ativo', 'preço na faixa: vai direto ao ar')
    // publicou com o preço certo e depois baixou para muito abaixo: volta para a verificação
    const baixou = await chamar('PUT', `/anuncios/${normal.dados.id}`, { cookie: conta.cookie, json: { preco: 90 } })
    assert.equal(baixou.status, 200, JSON.stringify(baixou.dados))
    assert.equal(baixou.dados.status, 'verificacao')
    assert.deepEqual(baixou.dados.verificacao.sinais, ['preco_muito_baixo'])
  })
})

describe('Fotos de anúncio fora do ar', () => {
  test('rascunho: a foto só abre para a dona; anúncio que não existe: 404', async () => {
    const conta = await contaDeVerdade('rascunho com foto')
    const r = await chamar('POST', '/anuncios', { cookie: conta.cookie, form: formulario({ titulo: 'Rascunho com foto', status: 'rascunho' }, [await LISA()]) })
    assert.equal(r.status, 201)
    const foto = origem + r.dados.fotos[0].pequena
    assert.equal((await chamar('GET', foto)).status, 404)
    assert.equal((await chamar('GET', foto, { cookie: diego })).status, 404)
    assert.equal((await chamar('GET', foto, { cookie: conta.cookie })).status, 200)
    assert.equal((await chamar('GET', `${origem}/api/uploads/anuncios/99999999/qualquer-400.webp`)).status, 404)
    // o mesmo arquivo por outro caminho (número codificado, barra dobrada, ponto, maiúscula): também 404
    const [, id, arquivo] = r.dados.fotos[0].pequena.match(/anuncios\/(\d+)\/(.+)$/)
    const codificado = [...id].map((c) => `%3${c}`).join('')
    for (const desvio of [`anuncios/${codificado}/${arquivo}`, `anuncios//${id}/${arquivo}`, `anuncios/./${id}/${arquivo}`, `ANUNCIOS/${id}/${arquivo}`, `anuncios/${id}/${arquivo.replace('-400', '%2D400')}`]) {
      const resposta = await pedirSemNormalizar(`/api/uploads/${desvio}`)
      assert.equal(resposta, 404, desvio)
    }
  })
})

describe('Denúncias: as 8 categorias e o perfil', () => {
  test('denunciar um anúncio com as categorias novas (e a antiga "falso" continua aceita)', async () => {
    const conta = await contaDeVerdade('denuncia anúncio')
    const anuncio = (await publicar(diego, { titulo: 'Anúncio para denunciar' }, [await LISA()])).dados
    anunciosDoSeed.push(anuncio.id)
    const r = await chamar('POST', `/anuncios/${anuncio.id}/denuncia`, { cookie: conta.cookie, json: { motivo: 'falsificado' } })
    assert.equal(r.status, 201, JSON.stringify(r.dados))
    const outra = await contaDeVerdade('denuncia anúncio 2')
    assert.equal((await chamar('POST', `/anuncios/${anuncio.id}/denuncia`, { cookie: outra.cookie, json: { motivo: 'falso' } })).status, 201)
    const terceira = await contaDeVerdade('denuncia anúncio 3')
    assert.equal((await chamar('POST', `/anuncios/${anuncio.id}/denuncia`, { cookie: terceira.cookie, json: { motivo: 'perfil_falso' } })).status, 400, 'perfil falso é de perfil, não de anúncio')
  })

  test('denunciar um perfil sem conversa: uma vez por pessoa, nunca o próprio, e o motivo é conferido', async () => {
    const alvo = await contaDeVerdade('perfil denunciado')
    const quem = await contaDeVerdade('quem denuncia perfil')
    const r = await chamar('POST', `/usuarios/${alvo.id}/denuncia`, { cookie: quem.cookie, json: { motivo: 'perfil_falso', descricao: 'Usa o nome e a foto de outra pessoa.' } })
    assert.equal(r.status, 201, JSON.stringify(r.dados))
    assert.equal(r.dados.denuncia.motivo, 'perfil_falso')
    assert.equal((await chamar('POST', `/usuarios/${alvo.id}/denuncia`, { cookie: quem.cookie, json: { motivo: 'golpe' } })).status, 409)
    assert.equal((await chamar('GET', `/usuarios/${alvo.id}/denuncia`, { cookie: quem.cookie })).dados.denuncia.motivo, 'perfil_falso')
    assert.equal((await chamar('POST', `/usuarios/${quem.id}/denuncia`, { cookie: quem.cookie, json: { motivo: 'golpe' } })).status, 400, 'o próprio perfil')
    assert.equal((await chamar('POST', `/usuarios/${alvo.id}/denuncia`, { cookie: alvo.cookie, json: { motivo: 'xingou' } })).status, 400)
    assert.equal((await chamar('POST', `/usuarios/${alvo.id}/denuncia`, { json: { motivo: 'golpe' } })).status, 401)
    assert.equal((await chamar('POST', '/usuarios/99999999/denuncia', { cookie: quem.cookie, json: { motivo: 'golpe' } })).status, 404)
  })

  test('3 pessoas denunciando o perfil: a conta fica bloqueada até a revisão', async () => {
    const alvo = await contaDeVerdade('perfil com 3 denúncias')
    for (const motivo of ['foto_de_outro', 'suspeito', 'golpe']) {
      const quem = await contaDeVerdade(`denunciante ${motivo}`)
      await db.query('UPDATE usuario SET criado_em = NOW() - INTERVAL 30 DAY WHERE id = ?', [quem.id]) // conta com mais de 7 dias
      assert.equal((await chamar('POST', `/usuarios/${alvo.id}/denuncia`, { cookie: quem.cookie, json: { motivo } })).status, 201)
    }
    assert.equal((await chamar('GET', '/perfil', { cookie: alvo.cookie })).status, 401)
  })

  test('3 contas criadas na hora não bloqueiam ninguém sozinhas (a denúncia fica para a equipe)', async () => {
    const alvo = await contaDeVerdade('alvo de contas novas')
    for (const motivo of ['golpe', 'suspeito', 'perfil_falso']) {
      const quem = await contaDeVerdade(`conta nova ${motivo}`)
      assert.equal((await chamar('POST', `/usuarios/${alvo.id}/denuncia`, { cookie: quem.cookie, json: { motivo } })).status, 201)
    }
    assert.equal((await chamar('GET', '/perfil', { cookie: alvo.cookie })).status, 200)
    const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM denuncia WHERE denunciado_id = ? AND situacao = 'aberta'", [alvo.id])
    assert.equal(total, 3)
  })
})
