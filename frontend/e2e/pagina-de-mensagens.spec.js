// Página de Mensagens ("Prosa de vizinho"). No computador, sem conversa aberta, o lado direito mostra quem
// espera resposta (com o botão de responder), os números que filtram a lista e a dica do dia. No celular, a
// faixa "Uai! N pessoas te esperando" tem o Ver, que mostra só as conversas com mensagem nova.
// Conversa 1 do seed: Larissa (2) comprando a air fryer do Diego (1).
import { devices, expect, test } from '@playwright/test'
import { entrarComo, vigiarErros } from './ajuda.js'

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

    // "Responder Larissa" abre a conversa, que vira o cartão verde-limão da lista
    await cartao.getByRole('link', { name: 'Responder Larissa' }).click()
    await expect(vendedor).toHaveURL(new RegExp(`/conversas/${CONVERSA}$`))
    await expect(vendedor.locator('.msgs')).toContainText(texto)
    await expect(daLarissa).toHaveClass(/\bon\b/)
    await expect(daLarissa).toHaveCSS('background-color', 'rgb(198, 254, 50)')
    await expect(vendedor.locator('.painel-prosa')).toHaveCount(0)
    expect(erros).toEqual([])
    await contexto.close()
  })

  test('no celular, a faixa da carinha diz quantas pessoas esperam e o Ver mostra só as conversas novas', async ({ browser }) => {
    await larissaPergunta(browser)
    const contexto = await browser.newContext({ ...devices['Pixel 7'] })
    const vendedor = await contexto.newPage()
    await entrarComo(vendedor, 1)
    await vendedor.goto('/conversas')

    const faixa = vendedor.locator('.faixa-uai')
    await expect(faixa).toContainText('Uai, Diego!')
    await expect(faixa).toContainText(/\d+ pessoas? te esperando/)
    await expect(vendedor.locator('.painel-prosa')).toBeHidden()
    await faixa.getByRole('button', { name: 'Ver as conversas com mensagem nova' }).click()
    await expect(vendedor.locator('.chips-conv').getByRole('button', { name: /^Novas/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(faixa).toHaveCount(0)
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
})
