// A barra de baixo do celular (a barra branca encaixada embaixo, com a bolha verde-limão): a ordem Início,
// Categorias, Anunciar, Mensagens e Perfil; a bolha no botão da página, deslizando quando a página muda; some na
// conversa aberta e enquanto a pessoa digita; nada fica atrás dela; no computador ela não aparece.
import { devices, expect, test } from '@playwright/test'
import { entrarComo, semMapaDaInternet, vigiarErros } from './ajuda.js'

// rola até o fim da página e devolve onde o rodapé e o © terminam e onde a barra começa (em px da tela)
async function fimDaPagina(page, rodape, copia) {
  let medidas
  // a página inicial carrega os achados depois: rola de novo até o rodapé encostar no fim da tela
  await expect.poll(async () => {
    medidas = await page.evaluate(([r, c]) => {
      window.scrollTo(0, document.documentElement.scrollHeight)
      return {
        tela: window.innerHeight,
        fimDoRodape: document.querySelector(r).getBoundingClientRect().bottom,
        fimDoCopy: document.querySelector(c).getBoundingClientRect().bottom,
        topoDaBarra: document.querySelector('.barra-de-baixo').getBoundingClientRect().top,
      }
    }, [rodape, copia])
    return Math.round(medidas.fimDoRodape - medidas.tela)
  }).toBe(0)
  return medidas
}

test.describe('Barra de baixo do celular', () => {
  test('encaixada embaixo de ponta a ponta, e no fim das páginas o rodapé termina atrás dela', async ({ browser }) => {
    const contexto = await browser.newContext({ ...devices['Pixel 7'] })
    const page = await contexto.newPage()
    const erros = vigiarErros(page)
    await semMapaDaInternet(page)
    await page.goto('/')

    // colada na borda de baixo e nos dois lados: nada da página aparece em volta dela (não fica "solta")
    const barra = page.getByRole('navigation', { name: 'Navegação principal' })
    await expect(barra).toBeVisible()
    const tela = page.viewportSize()
    const caixa = await barra.boundingBox()
    expect(caixa.x).toBe(0)
    expect(Math.round(caixa.width)).toBe(tela.width)
    expect(Math.round(caixa.y + caixa.height)).toBe(tela.height)

    // no fim da página inicial, o rodapé vai até a borda (passa atrás dos cantos redondos) e o © fica acima da barra
    const inicio = await fimDaPagina(page, 'footer.rodape', '.rodape-copy')
    expect(inicio.fimDoCopy).toBeLessThanOrEqual(inicio.topoDaBarra)
    // nas outras páginas, o mesmo com o rodapé delas
    await page.goto('/busca')
    const busca = await fimDaPagina(page, 'footer.mkt-rodape', '.mkt-rodape-copy')
    expect(busca.fimDoCopy).toBeLessThanOrEqual(busca.topoDaBarra)
    expect(erros).toEqual([])
    await contexto.close()
  })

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
