// Memória do aparelho da criptografia do chat (src/services/cripto/armazenamentoLocal.js) em navegador de verdade.
// Roda com: npm run test:cripto:navegadores
//
// 1. Fechar o navegador e abrir de novo: continua reconhecendo as mensagens antigas (cópia recusada),
//    as edições (edição antiga recusada), a fronteira, o início e as chaves já conferidas.
// 2. Duas abas ao mesmo tempo nunca aceitam o mesmo id em mensagens diferentes.
// 3. Uma versão nova do site (banco local com versão maior) não apaga nada, nem com outra aba aberta.
import { expect, test } from '@playwright/test'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const PASTA_CRIPTO = path.join(import.meta.dirname, '..', 'src', 'services', 'cripto')
const PASTA_NOBLE = path.join(import.meta.dirname, '..', 'node_modules', '@noble', 'hashes')
const CSP = "default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'"
const PAGINA = '<!doctype html><meta charset="utf-8"><title>cripto</title><script type="module" src="/pagina.js"></script>'
const PAGINA_JS = [
  "import * as P from '/cripto/protocolo.js'",
  "import * as A from '/cripto/armazenamentoLocal.js'",
  "import * as C from '/cripto/confiancaNasChaves.js'",
  'window.cripto = { P, A, C }',
  'window.pronto = true',
].join('\n')

let servidor
let endereco

// Serve só os arquivos da criptografia, com o CSP do site. O navegador não resolve "@noble/hashes/...",
// então aqui o servidor faz o papel do Vite.
test.beforeAll(async () => {
  servidor = http.createServer(async (pedido, resposta) => {
    const caminho = new URL(pedido.url, 'http://x').pathname
    let corpo = null
    let tipo = 'text/javascript; charset=utf-8'
    try {
      if (caminho === '/') { corpo = PAGINA; tipo = 'text/html; charset=utf-8' }
      else if (caminho === '/pagina.js') corpo = PAGINA_JS
      else if (/^\/cripto\/\w+\.js$/.test(caminho)) {
        corpo = (await fs.readFile(path.join(PASTA_CRIPTO, caminho.slice(8)), 'utf8')).replace("'@noble/hashes/scrypt.js'", "'/noble/scrypt.js'")
      } else if (/^\/noble\/[\w./-]+\.js$/.test(caminho) && !caminho.includes('..')) corpo = await fs.readFile(path.join(PASTA_NOBLE, caminho.slice(7)))
    } catch { corpo = null }
    if (corpo === null) return resposta.writeHead(404).end()
    resposta.writeHead(200, { 'content-type': tipo, 'content-security-policy': CSP })
    resposta.end(corpo)
  })
  await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto))
  endereco = `http://localhost:${servidor.address().port}/`
})
test.afterAll(() => servidor?.close())

async function carregar(pagina) {
  await pagina.goto(endereco)
  await pagina.waitForFunction(() => window.pronto === true)
}

// Abre o navegador com um perfil guardado numa pasta (como o navegador de verdade, que guarda os dados no disco).
async function abrirNavegador(playwright, testInfo, pasta) {
  const uso = testInfo.project.use
  const opcoes = { viewport: uso.viewport, userAgent: uso.userAgent, deviceScaleFactor: uso.deviceScaleFactor, hasTouch: uso.hasTouch }
  if (uso.channel) opcoes.channel = uso.channel
  if (uso.isMobile) opcoes.isMobile = true
  const contexto = await playwright[uso.defaultBrowserType].launchPersistentContext(pasta, opcoes)
  const pagina = contexto.pages()[0] ?? await contexto.newPage()
  await carregar(pagina)
  return { contexto, pagina }
}

test('fechar o navegador e abrir de novo: continua reconhecendo mensagens antigas, edições e chaves conferidas', async ({ playwright }, testInfo) => {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), 'desapegauai-cripto-'))
  try {
    // ---- primeira vez: guarda a minha chave, aceita uma mensagem e a edição 2, confere a chave do contato
    let { contexto, pagina } = await abrirNavegador(playwright, testInfo, pasta)
    const dados = await pagina.evaluate(async () => {
      const { P, A, C } = window.cripto
      const [eu, contato, conversa] = [11, 22, 7]
      const meu = await P.criarParDeChaves()
      const dele = await P.criarParDeChaves()
      const impMeu = await P.impressaoDaChave(meu.publica)
      const impDele = await P.impressaoDaChave(dele.publica)
      await A.guardarMinhaChave(eu, { chaveId: 501, publica: meu.publica, impressao: impMeu, privada: meu.privada })
      const inicio = await A.inicioDaCriptografia(eu)
      const meta = { conversaId: conversa, remetenteId: contato, chaveRemetenteId: 702, chaveDestinatarioId: 501 }
      const contexto = { conversaId: conversa, impressaoRemetente: impDele, impressaoDestinatario: impMeu }
      const kDele = await P.chaveDaConversa(dele.privada, meu.publica, contexto)
      const original = await P.cifrarMensagem('Ainda tenho a bicicleta', kDele, meta)
      const edicao1 = await P.cifrarMensagem('Ainda tenho a bicicleta (R$ 300)', kDele, meta, { id: original.id, edicao: 1 })
      const edicao2 = await P.cifrarMensagem('Ainda tenho a bicicleta (R$ 280)', kDele, meta, { id: original.id, edicao: 2 })
      const kMeu = await P.chaveDaConversa(meu.privada, dele.publica, contexto)
      const r0 = await A.avaliarERegistrar(eu, conversa, [{ mensagemId: 40, ...(await P.abrirMensagem(original.cifra, kMeu, meta)) }], { idsCifradas: [40] })
      const r2 = await A.avaliarERegistrar(eu, conversa, [{ mensagemId: 40, ...(await P.abrirMensagem(edicao2.cifra, kMeu, meta)) }])
      await A.conferirChaveDoContato(eu, contato, impDele) // primeiro uso
      await A.decidirSobreContato(eu, contato, (registro) => C.marcarConferida(registro, impDele)) // código comparado
      // depois eu troco a minha chave: a nova vira a ativa e a antiga fica para as mensagens antigas
      const meu2 = await P.criarParDeChaves()
      const impMeu2 = await P.impressaoDaChave(meu2.publica)
      await A.guardarMinhaChave(eu, { chaveId: 502, publica: meu2.publica, impressao: impMeu2, privada: meu2.privada })
      const persistente = await A.pedirArmazenamentoPersistente()
      A.fecharBanco()
      return {
        aceitas: [r0.resultados.get(40).aceita, r2.resultados.get(40).aceita],
        inicio, impMeu, impMeu2, impDele, meta, persistente,
        publicaDele: P.b64u(dele.publica), original: original.cifra, edicao1: edicao1.cifra,
      }
    })
    expect(dados.aceitas).toEqual([true, true])
    testInfo.annotations.push({ type: 'storage.persist()', description: String(dados.persistente) })
    await contexto.close() // fecha o navegador inteiro

    // ---- abre de novo, com o mesmo perfil
    ;({ contexto, pagina } = await abrirNavegador(playwright, testInfo, pasta))
    const depois = await pagina.evaluate(async (d) => {
      const { P, A, C } = window.cripto
      const [eu, contato, conversa] = [11, 22, 7]
      const ativa = await A.minhaChaveAtiva(eu)
      const todas = await A.minhasChaves(eu)
      const minha = todas.find((chave) => chave.chaveId === 501) // a mensagem antiga foi cifrada para a chave antiga
      const exportou = await crypto.subtle.exportKey('jwk', minha.privada).then(() => true, () => false)
      const exportouAtiva = await crypto.subtle.exportKey('pkcs8', ativa.privada).then(() => true, () => false)
      const kMeu = await P.chaveDaConversa(minha.privada, P.lerPublica(d.publicaDele), { conversaId: conversa, impressaoRemetente: d.impDele, impressaoDestinatario: d.impMeu })
      const original = await P.abrirMensagem(d.original, kMeu, d.meta) // a chave guardada continua abrindo
      const edicao1 = await P.abrirMensagem(d.edicao1, kMeu, d.meta)
      const copia = await A.avaliarERegistrar(eu, conversa, [{ mensagemId: 55, ...original }]) // o servidor reinsere a original
      const antiga = await A.avaliarERegistrar(eu, conversa, [{ mensagemId: 40, ...edicao1 }]) // e volta uma edição antiga
      const atual = await A.avaliarERegistrar(eu, conversa, [{ mensagemId: 40, ...original, edicao: 2 }])
      const guardada = await A.lerConversa(eu, conversa)
      const contatoGuardado = await A.lerContato(eu, contato)
      const estado = C.estadoDaChave(contatoGuardado, d.impDele)
      const podiaEnviar = C.podeEnviar(contatoGuardado, d.impDele)
      // e uma chave diferente depois de reabrir: vira pendente e trava o envio
      const outra = await P.impressaoDaChave((await P.criarParDeChaves()).publica)
      const troca = await A.conferirChaveDoContato(eu, contato, outra)
      // a própria chave: a ativa bate com a do servidor; outra impressão é alerta; outra conta não tem chave aqui
      const minhaChave = [
        await A.conferirMinhaChave(eu, d.impMeu2),
        await A.conferirMinhaChave(eu, d.impMeu),
        await A.conferirMinhaChave(12, d.impMeu2),
      ]
      // outra conta no mesmo navegador não vê o estado desta
      const outraConta = { conversa: await A.lerConversa(12, conversa), contato: await A.lerContato(12, contato) }
      return {
        chaves: todas.map((c) => c.chaveId).sort(), ativa: ativa.chaveId, exportouAtiva, minhaChave, outraConta,
        disponivel: await A.armazenamentoDisponivel(),
        extractable: minha.privada.extractable, exportou, texto: original.texto,
        copia: copia.resultados.get(55), antiga: antiga.resultados.get(40), atual: atual.resultados.get(40),
        fronteira: guardada.fronteiraId, inicio: await A.inicioDaCriptografia(eu),
        estado, podiaEnviar, troca: troca.situacao.situacao, anteriorConferida: troca.situacao.anteriorConferida,
        podeEnviarDepoisDaTroca: C.podeEnviar(troca.registro, outra), mostraChaveNova: C.podeMostrar(troca.registro, outra),
      }
    }, dados)
    expect(depois.chaves).toEqual([501, 502])
    expect(depois.ativa).toBe(502)
    expect(depois.exportouAtiva).toBe(false)
    expect(depois.minhaChave).toEqual(['ok', 'diferente', 'sem_chave_neste_aparelho'])
    expect(depois.outraConta.conversa).toEqual({ registro: { porId: {}, porMensagem: {} }, fronteiraId: null })
    expect(depois.outraConta.contato).toBeNull()
    expect(depois.disponivel).toBe(true)
    expect(depois.extractable).toBe(false)
    expect(depois.exportou).toBe(false)
    expect(depois.texto).toBe('Ainda tenho a bicicleta')
    expect(depois.copia).toEqual({ aceita: false, motivo: 'repetida' })
    expect(depois.antiga).toEqual({ aceita: false, motivo: 'edicao_antiga' })
    expect(depois.atual.aceita).toBe(true)
    expect(depois.fronteira).toBe(40)
    expect(depois.inicio).toBe(dados.inicio)
    expect(depois.estado).toBe('conferida')
    expect(depois.podiaEnviar).toBe(true)
    expect(depois.troca).toBe('mudou')
    expect(depois.anteriorConferida).toBe(true)
    expect(depois.podeEnviarDepoisDaTroca).toBe(false)
    expect(depois.mostraChaveNova).toBe(false)
    await contexto.close()
  } finally {
    await fs.rm(pasta, { recursive: true, force: true }).catch(() => {})
  }
})

test('duas abas ao mesmo tempo nunca aceitam o mesmo id em mensagens diferentes', async ({ context }) => {
  const abas = [await context.newPage(), await context.newPage()]
  for (const aba of abas) await carregar(aba)
  await abas[1].evaluate(() => {
    window.avisos = 0
    window.cripto.A.ouvirMudancas(() => { window.avisos++ })
  })
  // 40 rodadas: nas duas abas, o mesmo id chega em mensagens diferentes do servidor, ao mesmo tempo
  const rodar = async ({ base }) => {
    const { A } = window.cripto
    const aceitas = []
    for (let i = 0; i < 40; i++) {
      const r = await A.avaliarERegistrar(11, 9, [{ mensagemId: base + i, id: `id-${i}`, edicao: 0 }])
      aceitas.push(r.resultados.get(base + i).aceita)
    }
    return aceitas
  }
  const [daPrimeira, daSegunda] = await Promise.all([abas[0].evaluate(rodar, { base: 1000 }), abas[1].evaluate(rodar, { base: 2000 })])
  for (let i = 0; i < 40; i++) expect(Number(daPrimeira[i]) + Number(daSegunda[i]), `id-${i}`).toBe(1)
  const final = await abas[0].evaluate(async () => (await window.cripto.A.lerConversa(11, 9)).registro)
  for (let i = 0; i < 40; i++) {
    const dono = final.porId[`id-${i}`].mensagemId
    expect(dono === 1000 + i ? daPrimeira[i] : daSegunda[i], `id-${i} gravado para a aba que aceitou`).toBe(true)
  }
  // a outra aba é avisada (só para atualizar a tela; a segurança vem da transação)
  expect(await abas[1].evaluate(() => window.avisos)).toBeGreaterThan(0)
})

test('uma versão nova do site não apaga o que estava guardado, mesmo com outra aba aberta', async ({ context }) => {
  const [aba, outraAba] = [await context.newPage(), await context.newPage()]
  for (const p of [aba, outraAba]) await carregar(p)
  await aba.evaluate(async () => {
    const { A, C } = window.cripto
    await A.avaliarERegistrar(11, 3, [{ mensagemId: 70, id: 'aa', edicao: 4 }], { idsCifradas: [70] })
    await A.decidirSobreContato(11, 22, () => C.marcarConferida(null, 'k1'))
  })
  await outraAba.evaluate(() => window.cripto.A.lerConversa(11, 3)) // a outra aba fica com a versão 1 aberta
  const depois = await aba.evaluate(async () => {
    const { A } = window.cripto
    A.fecharBanco()
    // "versão 2 do site": as migrações de antes e uma nova, que cria outra loja
    const banco = await A.abrirBanco({ versao: 2, migracoes: { ...A.MIGRACOES, 2: (b) => b.createObjectStore('novidade_da_v2') } })
    const ler = (loja, chave) => new Promise((ok, erro) => {
      const pedido = banco.transaction(loja).objectStore(loja).get(chave)
      pedido.onsuccess = () => ok(pedido.result)
      pedido.onerror = () => erro(pedido.error)
    })
    return {
      versao: banco.version,
      lojas: [...banco.objectStoreNames].sort(),
      conversa: await ler('conversas', '11:3'),
      contato: await ler('contatos', '11:22'),
    }
  })
  expect(depois.versao).toBe(2)
  expect(depois.lojas).toEqual(['chaves', 'contas', 'contatos', 'conversas', 'novidade_da_v2'])
  expect(depois.conversa.registro.porId.aa).toEqual({ mensagemId: 70, edicao: 4 })
  expect(depois.conversa.fronteiraId).toBe(70)
  expect(depois.contato.chaves.k1.estado).toBe('conferida')
})
