// A busca de anúncios perdoa erro de digitação e palavras fora de ordem (services/buscaToleranteService.js):
// "geladera" acha "Geladeira" e "zorbax cinza" acha "Sofá Zorbax de 3 lugares, cinza".
// A palavra Zorbax separa os anúncios deste teste dos outros.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import sharp from 'sharp'

process.env.PERMITIR_LOGIN_TESTE = 'true'
const { app } = await import('../src/app.js')
const { db } = await import('../src/config/db.js')
const servidor = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)) })
const base = `http://127.0.0.1:${servidor.address().port}/api`
const LOCAL = 'cidade_id=1&raio_km=10'
const criados = []
let vendedor

async function chamar(metodo, caminho, { cookie, form } = {}) {
  const r = await fetch(base + caminho, { method: metodo, headers: cookie ? { Cookie: cookie } : {}, body: form })
  const texto = await r.text()
  return { status: r.status, dados: texto ? JSON.parse(texto) : null, texto }
}
const buscar = async (texto) => (await chamar('GET', `/localizacao/proximos?${LOCAL}&busca=${encodeURIComponent(texto)}`)).dados
const titulos = (resposta) => resposta.itens.map((item) => item.titulo)

before(async () => {
  const entrada = await fetch(`${base}/auth/teste`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario_id: 3 }) })
  vendedor = entrada.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  const foto = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#3E8B22' } }).jpeg().toBuffer()
  for (const campos of [
    { titulo: 'Geladeira Zorbax frost free', preco: 900, descricao: 'Funcionando, 300 litros.' },
    { titulo: 'Sofá Zorbax de 3 lugares', preco: 600, descricao: 'Tecido cinza, sem rasgos.' },
    { titulo: 'PlayStation 5 Zorbax', preco: 3000, descricao: 'Com dois controles e um jogo.' },
  ]) {
    const form = new FormData()
    for (const [campo, valor] of Object.entries({ categoria_id: '1', subcategoria_id: '1', bairro_id: '1', condicao: 'usado', descricao: 'Anúncio criado pelo teste automático.', declaracao_posse: 'true', forma_entrega: 'retirada', ...campos })) form.append(campo, String(valor))
    form.append('fotos', new Blob([foto], { type: 'image/jpeg' }), 'foto.jpg')
    const r = await chamar('POST', '/anuncios', { cookie: vendedor, form })
    assert.equal(r.status, 201, r.texto)
    criados.push(r.dados.id)
  }
})

after(async () => {
  for (const id of criados) await chamar('DELETE', `/anuncios/${id}`, { cookie: vendedor })
  await new Promise((ok) => servidor.close(ok))
  await db.end()
})

test('letra errada: "geladera zorbax" acha a Geladeira e a resposta diz qual texto valeu', async () => {
  const resposta = await buscar('geladera zorbax')
  assert.deepEqual(titulos(resposta), ['Geladeira Zorbax frost free'])
  assert.equal(resposta.busca_corrigida, 'geladeira zorbax')
})

test('palavras fora de ordem: "zorbax cinza" acha o sofá (cinza está na descrição) sem corrigir nada', async () => {
  const resposta = await buscar('zorbax cinza')
  assert.deepEqual(titulos(resposta), ['Sofá Zorbax de 3 lugares'])
  assert.equal(resposta.busca_corrigida, null)
})

test('a frase que existe continua valendo como antes, sem acento e sem maiúscula', async () => {
  const resposta = await buscar('sofa zorbax')
  assert.deepEqual(titulos(resposta), ['Sofá Zorbax de 3 lugares'])
  assert.equal(resposta.busca_corrigida, null)
})

// 29/11: "ps5" e "videogame" não achavam o "PlayStation 5", embora a IA de compras soubesse que é um videogame
test('apelido do produto: "ps5" e "videogame" acham o PlayStation 5 pela IA, e a resposta diz o tipo', async () => {
  for (const escrito of ['ps5', 'videogame', 'video game']) {
    const resposta = await buscar(escrito)
    assert.ok(titulos(resposta).includes('PlayStation 5 Zorbax'), `${escrito}: ${titulos(resposta)}`)
    assert.equal(resposta.busca_corrigida, 'videogames', escrito)
  }
  // o que já aparece num anúncio continua valendo como foi escrito (a IA não troca a busca à toa)
  const exato = await buscar('playstation zorbax')
  assert.deepEqual(titulos(exato), ['PlayStation 5 Zorbax'])
  assert.equal(exato.busca_corrigida, null)
})

test('o que não existe continua sem resultado: nada é inventado', async () => {
  const resposta = await buscar('zzzqqqx zorbax')
  assert.equal(resposta.total, 0)
  assert.equal(resposta.busca_corrigida, null)
})

test('a comparação da IA e o mapa usam a mesma correção', async () => {
  const comparacao = await chamar('GET', `/comparacao/busca?${LOCAL}&busca=${encodeURIComponent('geladera zorbax')}`)
  assert.equal(comparacao.status, 200, comparacao.texto)
  const mapa = await chamar('GET', `/localizacao/mapa?bbox=-43.2,-21.0,-42.6,-20.5&busca=${encodeURIComponent('geladera zorbax')}`)
  assert.equal(mapa.status, 200, mapa.texto)
  assert.equal(mapa.dados.total, 1)
})
