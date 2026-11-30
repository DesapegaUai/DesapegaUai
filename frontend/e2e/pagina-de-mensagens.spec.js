// Página de Mensagens ("Prosa de vizinho"). No computador, sem conversa aberta, o lado direito mostra quem
// espera resposta (com o botão de responder), os números que filtram a lista e a dica do dia. No celular, a
// faixa "Uai! N pessoas te esperando" tem o Ver, que mostra só as conversas com mensagem nova.
// Conversa 1 do seed: Larissa (2) comprando a air fryer do Diego (1).
import { devices, expect, test } from '@playwright/test'
import { criarAnuncioPelaApi, entrarComo, vigiarErros } from './ajuda.js'

const CONVERSA = 1

// a Larissa manda uma mensagem nova para o Diego
async function larissaPergunta(browser) {
  const contexto = await browser.newContext()
  const compradora = await contexto.newPage()
  await entrarComo(compradora, 2)
  const texto = `Ainda tem a air fryer? ${Date.now()}`
  expect((await compradora.request.post(`/api/conversas/${CONVERSA}/mensagens`, { data: { texto } })).ok()).toBeTruthy()
  await contexto.close()
  return texto
}

test.describe('Página de Mensagens', () => {
  test('no computador, o lado direito mostra quem espera resposta, filtra a lista e leva direto para a conversa', async ({ browser }) => {
    const texto = await larissaPergunta(browser)
    // os cartões flutuam devagar; com "menos movimento" (como pede quem tem enjoo com animação) ficam parados
    const contexto = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const vendedor = await contexto.newPage()
    const erros = vigiarErros(vendedor)
    await entrarComo(vendedor, 1)
    await vendedor.goto('/conversas')

    const painel = vendedor.locator('.painel-prosa')
    await expect(painel.getByRole('heading', { name: 'Uai, Diego!' })).toBeVisible()
    await expect(painel).toContainText(/\d+ pessoas? (está|estão) esperando sua resposta/)
    await expect(painel.locator('.prosa-dica')).toContainText('Dica da vez:')
    const cartao = painel.locator('.prosa-cartao').filter({ hasText: texto })
    await expect(cartao).toContainText('Larissa Andrade')
    await expect(cartao).toContainText('quer comprar')
    await expect(cartao).toContainText('Air fryer 4L')
    await expect(cartao.locator('.etiqueta-preco')).toHaveText('R$ 260')
    await expect(cartao).toHaveCSS('animation-name', 'none')
    await expect(vendedor.locator('.heroi-prosa')).toBeHidden() // o cabeçalho vivo é só do celular

    // a conversa com mensagem nova tem os brilhos e o número; o filtro "Novas" mostra quantas são
    const daLarissa = vendedor.locator(`.item-conv[href$="/conversas/${CONVERSA}"]`)
    await expect(daLarissa).toHaveClass(/nao-lida/)
    await expect(daLarissa.locator('.item-qtd')).toContainText(/\d+ mensage(m|ns) novas?/)
    await expect(vendedor.locator('.chips-conv').getByRole('button', { name: /^Novas\s*\d+$/ })).toBeVisible()

    // os números do painel filtram a lista
    await painel.getByRole('button', { name: /^Vendendo \d+$/ }).click()
    await expect(vendedor.locator('.chips-conv').getByRole('button', { name: 'Vendendo', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(daLarissa).toBeVisible()
    await painel.getByRole('button', { name: /^Comprando \d+$/ }).click()
    await expect(daLarissa).toHaveCount(0)
    await expect(vendedor.locator('.lista-vazia')).toHaveText('Nenhuma conversa em que você está comprando.')
    await vendedor.locator('.chips-conv').getByRole('button', { name: 'Todas', exact: true }).click()

    // "Responder Larissa" abre a conversa, que vira o cartão verde claro da lista
    await cartao.getByRole('link', { name: 'Responder Larissa' }).click()
    await expect(vendedor).toHaveURL(new RegExp(`/conversas/${CONVERSA}$`))
    await expect(vendedor.locator('.msgs')).toContainText(texto)
    await expect(daLarissa).toHaveClass(/\bon\b/)
    await expect(daLarissa).toHaveCSS('background-color', 'rgb(176, 222, 124)')
    await expect(vendedor.locator('.painel-prosa')).toHaveCount(0)
    expect(erros).toEqual([])
    await contexto.close()
  })

  test('no celular, o cabeçalho vivo diz quantas pessoas esperam e o Ver mostra só as conversas novas', async ({ browser }) => {
    await larissaPergunta(browser)
    const contexto = await browser.newContext({ ...devices['Pixel 7'] })
    const vendedor = await contexto.newPage()
    await entrarComo(vendedor, 1)
    await vendedor.goto('/conversas')

    const cabecalho = vendedor.locator('.heroi-prosa')
    await expect(cabecalho).toContainText('Mensagens')
    await expect(cabecalho).toContainText('Uai, Diego!')
    await expect(cabecalho).toContainText(/\d+ pessoas? te esperando/)
    await expect(cabecalho).toHaveCSS('background-image', /linear-gradient/)
    await expect(vendedor.locator('.painel-prosa')).toBeHidden()
    const ver = cabecalho.getByRole('button', { name: 'Ver as conversas com mensagem nova' })
    await ver.click()
    await expect(vendedor.locator('.chips-conv').getByRole('button', { name: /^Novas/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(ver).toHaveCount(0)
    // a data da lista é curta ("25 nov"), nunca "25 de novembro"
    for (const hora of await vendedor.locator('.item-hora').allTextContents()) expect(hora).not.toMatch(/ de /)
    const itens = vendedor.locator('.item-conv')
    await expect(itens.first()).toBeVisible()
    for (const item of await itens.all()) await expect(item).toHaveClass(/nao-lida/)
    // os filtros não ficam cortados: todos cabem na largura da lista
    const larguraDaLista = await vendedor.locator('.chips-conv').evaluate((el) => el.getBoundingClientRect().right)
    for (const botao of await vendedor.locator('.chips-conv .chip-s').all()) {
      expect(await botao.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(larguraDaLista)
    }
    await contexto.close()
  })

  test('conversa nova: a carinha convida, dá ideias de primeira mensagem e tocar numa manda na hora', async ({ browser }) => {
    // um anúncio novo do Diego (R$ 50), para a conversa começar vazia
    const doVendedor = await browser.newContext()
    const vendedor = await doVendedor.newPage()
    await entrarComo(vendedor, 1)
    const anuncio = await criarAnuncioPelaApi(vendedor, { titulo: 'Cadeira de escritório do teste', preco: '50' })

    const contexto = await browser.newContext({ ...devices['Pixel 7'], reducedMotion: 'reduce' })
    const comprador = await contexto.newPage()
    const erros = vigiarErros(comprador)
    await entrarComo(comprador, 3)
    const conversa = (await (await comprador.request.post('/api/conversas', { data: { anuncio_id: anuncio.id } })).json()).conversa.id
    await comprador.goto(`/conversas/${conversa}`)

    const convite = comprador.locator('.prosa-nova')
    await expect(convite).toContainText('Puxe uma prosa com Diego!')
    await expect(convite).toContainText('Dica da vez:')
    const ideias = convite.getByRole('group', { name: 'Ideias de primeira mensagem' }).getByRole('button')
    await expect(ideias).toHaveText(['Oi! Ainda está disponível?', 'Posso buscar hoje?', 'Faz por R$ 45?'])
    // o preço no topo da conversa é a etiqueta verde claro
    await expect(comprador.locator('.conv-anuncio .etiqueta-preco').first()).toHaveText('R$ 50')

    await ideias.first().click()
    await expect(comprador.locator('.linha-msg.eu').last()).toContainText('Oi! Ainda está disponível?')
    await expect(convite).toHaveCount(0)
    // o dia fica na etiqueta verde claro e chega para o vendedor
    await expect(comprador.locator('.dia span').first()).toHaveCSS('background-color', 'rgb(176, 222, 124)')
    await expect.poll(async () => (await (await vendedor.request.get(`/api/conversas/${conversa}/mensagens`)).json()).mensagens.map((m) => m.texto)).toContain('Oi! Ainda está disponível?')
    expect(erros).toEqual([])

    await vendedor.request.delete(`/api/anuncios/${anuncio.id}`)
    await contexto.close()
    await doVendedor.close()
  })

  test('a busca de conversas não liga para acento e perdoa erro de digitação', async ({ page }) => {
    const erros = vigiarErros(page)
    await entrarComo(page, 2)
    await page.goto('/conversas')
    const lista = page.getByRole('region', { name: 'Lista de conversas' })
    const busca = page.getByLabel('Buscar por nome ou produto')
    await expect(lista).toContainText('Diego')
    await busca.fill('diogo') // o nome é Diego
    await expect(lista).toContainText('Diego')
    await busca.fill('ar fryer') // o anúncio é "Air fryer 4L"
    await expect(lista).toContainText('Diego')
    await busca.fill('xyzxyz')
    await expect(lista).toContainText('Nenhuma conversa com "xyzxyz".')
    expect(erros).toEqual([])
  })
})
