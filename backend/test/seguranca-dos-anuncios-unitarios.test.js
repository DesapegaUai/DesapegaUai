// Testes unitários da segurança dos anúncios (29/11): cada regra testada sozinha, sem a API e sem o banco.
//   - moderação de texto: golpe, produto proibido e links (o que barra e, tão importante quanto, o que passa);
//   - impressão digital da foto (dHash): a mesma foto com outro tamanho e compressão é reconhecida, foto
//     diferente não, foto lisa não tem impressão;
//   - duas fotos iguais no mesmo envio.
import assert from 'node:assert/strict'
import { after, describe, test } from 'node:test'
import sharp from 'sharp'

const { categoriaProibida, exigirTextoPermitido, linkPerigoso, linksDoTexto } = await import('../src/services/moderacaoDeTexto.js')
const { distancia, exigirFotosDiferentes, impressaoDaFoto } = await import('../src/services/analiseDeRisco.js')
const { db } = await import('../src/config/db.js')

after(() => db.end()) // o módulo da análise abre o pool do banco (sem usar)

describe('Golpe (anúncio e chat)', () => {
  const barra = [
    ['anuncio', 'Pagamento adiantado via pix para reservar'],
    ['anuncio', 'Faz um sinal de 50 reais pra reservar'],
    ['anuncio', 'Envio pelos correios, pague o frete antes'],
    ['chat', 'me passa o código que chegou no seu celular'],
    ['chat', 'manda o codigo de verificação do whatsapp'],
    ['anuncio', 'PAGAMENTO ANTECIPADO'],
    // número no lugar de letra (o normalizador desfaz em palavra que começa com letra; "4d14nt4do", começando
    // com número, ainda escapa: limite conhecido da normalização)
    ['anuncio', 'p4g4m3nto ad14nt4do'],
  ]
  const passa = [
    ['anuncio', 'Aceito pix na entrega'],
    ['anuncio', 'Não peço pagamento adiantado, só na retirada'],
    ['anuncio', 'Sem sinal: você paga quando ver o produto'],
    ['chat', 'qual o código do produto?'],
    ['chat', 'posso pagar no pix quando eu buscar?'],
  ]
  for (const [onde, texto] of barra) test(`barra: "${texto}"`, () => assert.equal(categoriaProibida(texto, onde), 'golpe'))
  for (const [onde, texto] of passa) test(`passa: "${texto}"`, () => assert.equal(categoriaProibida(texto, onde), null))
  test('na avaliação o golpe não é regra (a pessoa pode contar o que aconteceu)', () => {
    assert.equal(categoriaProibida('ele pediu pagamento adiantado', 'avaliacao'), null)
  })
})

describe('Produto proibido (anúncio)', () => {
  const barra = [
    'Tênis Nike réplica primeira linha',
    'Relógio Rolex replica',
    'Produto falsificado',
    'Jogo pirata do PS2',
    'iPhone com icloud bloqueado',
    'Celular roubado barato',
    'IMEI bloqueado, só peças',
    'Vendo vape ignite 5000 puffs',
    'Cigarro eletrônico descartável',
    'Faço CNH sem prova',
    'Vendo atestado médico',
  ]
  const passa = [
    'Réplica da Torre Eiffel decorativa',
    'Fantasia de pirata infantil',
    'Celular com nota, não é roubado',
    'Porta CNH de couro',
    'Capa para RG e CNH',
    'Tênis Nike original, com nota',
    'Livro: O roubo do diamante', // "roubo" não é "roubado"
  ]
  for (const texto of barra) test(`barra: "${texto}"`, () => assert.equal(categoriaProibida(texto, 'anuncio'), 'proibido'))
  for (const texto of passa) test(`passa: "${texto}"`, () => assert.equal(categoriaProibida(texto, 'anuncio'), null))
  test('no chat não vale (a conversa pode dizer "não é roubado" de mil jeitos)', () => {
    assert.equal(categoriaProibida('é roubado?', 'chat'), null)
  })
})

describe('Links', () => {
  test('acha o link, com ou sem http, e não confunde número, rua e ponto sem espaço', () => {
    assert.deepEqual(linksDoTexto('veja em www.loja.com/produto'), ['www.loja.com/produto'])
    assert.ok(linksDoTexto('https://bit.ly/abc').includes('https://bit.ly/abc'))
    assert.deepEqual(linksDoTexto('loja.com.br'), ['loja.com.br'])
    assert.ok(linksDoTexto('me chama no wa.me/5531999999999').length > 0)
    for (const semLink of ['Vendo celular.Com nota', 'Rua R.Silva/centro', 'medidas 1.80/2.00', 'R$ 1.500,00', 'fulano@gmail.com', 'versão 2.0']) {
      assert.deepEqual(linksDoTexto(semLink), [], semLink)
    }
  })

  test('perigoso: encurtador, IP, letra disfarçada, usuário@ antes do domínio, arquivo para instalar, imitação do site', () => {
    for (const link of ['https://bit.ly/abc', 'http://192.168.0.10/pix', 'https://xn--desapegaua-q9a.com/x', 'http://desapegauai.com.br@golpe.com',
      'http://site.net/app.apk', 'https://desapegauai-pix.com/pagar', 'javascript:alert(1)']) {
      assert.equal(linkPerigoso(link), true, link)
    }
    for (const link of ['https://maps.google.com/?q=vicosa', 'https://desapegauai.com.br/anuncio/3', 'www.loja.com/produto']) {
      assert.equal(linkPerigoso(link), false, link)
    }
  })

  test('anúncio: nenhum link (422 LINK_NAO_PERMITIDO, campo certo)', () => {
    assert.throws(
      () => exigirTextoPermitido({ titulo: 'Bicicleta', descricao: 'Mais fotos em www.loja.com/bike' }, { onde: 'anuncio' }),
      (erro) => erro.status === 422 && erro.codigo === 'LINK_NAO_PERMITIDO' && erro.campos[0] === 'descricao',
    )
  })

  test('chat: link comum passa, link perigoso é barrado (422 LINK_PERIGOSO)', () => {
    assert.doesNotThrow(() => exigirTextoPermitido({ texto: 'o ponto é aqui: https://maps.google.com/?q=vicosa' }, { onde: 'chat' }))
    assert.throws(
      () => exigirTextoPermitido({ texto: 'paga por aqui https://bit.ly/pix123' }, { onde: 'chat' }),
      (erro) => erro.status === 422 && erro.codigo === 'LINK_PERIGOSO',
    )
  })
})

// figuras para as fotos: formas e cores, para a foto ter "conteúdo" (foto lisa não tem impressão)
const figura = (desenho, largura = 640, altura = 480) => sharp(Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 640 480">${desenho}</svg>`,
)).png().toBuffer()
const BICICLETA = '<rect width="640" height="480" fill="#e8efe3"/><circle cx="180" cy="300" r="110" fill="none" stroke="#16281c" stroke-width="18"/><circle cx="470" cy="300" r="110" fill="none" stroke="#16281c" stroke-width="18"/><path d="M180 300 L300 160 L470 300 Z" fill="none" stroke="#3e8b22" stroke-width="16"/>'
const SOFA = '<rect width="640" height="480" fill="#fdf6e3"/><rect x="80" y="200" width="480" height="160" rx="30" fill="#8a4b2a"/><rect x="60" y="160" width="90" height="200" rx="25" fill="#6b3a20"/><rect x="490" y="160" width="90" height="200" rx="25" fill="#6b3a20"/>'

describe('Impressão digital da foto (dHash)', () => {
  test('a mesma foto com outro tamanho e em JPG dá (quase) a mesma impressão', async () => {
    const original = await impressaoDaFoto(await figura(BICICLETA))
    const menorEmJpg = await impressaoDaFoto(await sharp(await figura(BICICLETA, 320, 240)).jpeg({ quality: 60 }).toBuffer())
    assert.match(original, /^[0-9a-f]{16}$/)
    assert.ok(distancia(original, menorEmJpg) <= 6, `distância ${distancia(original, menorEmJpg)}`)
  })

  test('fotos diferentes ficam longe', async () => {
    const bicicleta = await impressaoDaFoto(await figura(BICICLETA))
    const sofa = await impressaoDaFoto(await figura(SOFA))
    assert.ok(distancia(bicicleta, sofa) > 6, `distância ${distancia(bicicleta, sofa)}`)
  })

  test('foto lisa (quase uma cor só) não tem impressão: não acusa repetição à toa', async () => {
    const lisa = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#3e8b22' } }).jpeg().toBuffer()
    assert.equal(await impressaoDaFoto(lisa), null)
  })

  test('distância: bits diferentes entre as duas impressões', () => {
    assert.equal(distancia('0000000000000000', '0000000000000000'), 0)
    assert.equal(distancia('0000000000000000', '000000000000000f'), 4)
    assert.equal(distancia('ffffffffffffffff', '0000000000000000'), 64)
  })

  test('duas fotos iguais no mesmo envio: 400 FOTO_REPETIDA; diferentes e lisas passam', () => {
    assert.throws(() => exigirFotosDiferentes(['00ff00ff00ff00ff', '00ff00ff00ff00fe']), (erro) => erro.status === 400 && erro.codigo === 'FOTO_REPETIDA')
    assert.doesNotThrow(() => exigirFotosDiferentes(['00ff00ff00ff00ff', 'ff00ff00ff00ff00', null, null]))
  })
})
