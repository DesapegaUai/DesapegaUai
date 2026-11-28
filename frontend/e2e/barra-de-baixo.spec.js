// A barra de baixo do celular (o dock branco flutuante com a bolha verde-limão): a ordem Início, Categorias,
// Anunciar, Mensagens e Perfil; a bolha no botão da página, deslizando quando a página muda; some na conversa
// aberta e enquanto a pessoa digita; nada fica atrás dela; no computador ela não aparece.
import { devices, expect, test } from '@playwright/test'
import { entrarComo, semMapaDaInternet, vigiarErros } from './ajuda.js'

test.describe('Barra de baixo do celular', () => {
  test('a ordem, a bolha que desliza até a página escolhida e a barra sumindo na conversa aberta', async ({ browser }) => {
    const contexto = await browser.newContext({ ...devices['Pixel 7'] })
    const page = await contexto.newPage()
    const erros = vigiarErros(page)
    await semMapaDaInternet(page)
    await entrarComo(page, 2)
    await page.goto('/busca')

    const barra = page.getByRole('navigation', { name: 'Navegação principal' })
    await expect(barra).toBeVisible()
    await expect(barra.getByRole('link')).toHaveText([/Início/, /Categorias/, /Anunciar/, /Mensagens/, /Perfil/])
    // na busca, a bolha fica em Categorias (explorar os anúncios)
    await expect(barra.getByRole('link', { name: 'Categorias' })).toHaveAttribute('aria-current', 'page')
    const bolha = page.locator('.bb-bolha')
    const xNaBusca = (await bolha.boundingBox()).x

    // tocar em Mensagens: a mesma barra continua e a bolha desliza até lá
    await barra.getByRole('link', { name: /^Mensagens/ }).click()
    await expect(page).toHaveURL(/\/conversas$/)
    await expect(barra.getByRole('link', { name: /^Mensagens/ })).toHaveAttribute('aria-current', 'page')
    await expect.poll(async () => (await bolha.boundingBox()).x).toBeGreaterThan(xNaBusca + 100)
    // a lista de conversas termina em cima da barra (nada fica escondido atrás dela)
    const lista = await page.locator('.lista-conv').boundingBox()
    expect(lista.y + lista.height).toBeLessThanOrEqual((await barra.boundingBox()).y + 1)

    // abrir uma conversa: a barra sai, a caixa de escrever fica embaixo
    await page.locator('a.item-conv').first().click()
    await expect(page).toHaveURL(/\/conversas\/\d+$/)
    await expect(page.locator('.barra-de-baixo')).toHaveCount(0)

    // no perfil, a bolha vai para o Perfil
    await page.goto('/perfil')
    await expect(barra.getByRole('link', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page')
    // digitando (o teclado sobe), a barra desce para não cobrir o campo
    await page.goto('/perfil/editar')
    const campo = page.locator('main input[type="text"], main textarea').first()
    await campo.focus()
    await expect(page.locator('.barra-de-baixo')).toHaveClass(/escondida/)
    await campo.blur()
    await expect(page.locator('.barra-de-baixo')).not.toHaveClass(/escondida/)
    expect(erros).toEqual([])
    await contexto.close()
  })

  test('no computador não tem a barra de baixo', async ({ page }) => {
    await semMapaDaInternet(page)
    await page.setViewportSize({ width: 1366, height: 800 })
    await entrarComo(page, 2)
    await page.goto('/perfil')
    await expect(page.locator('.barra-de-baixo')).toBeHidden()
  })
})
