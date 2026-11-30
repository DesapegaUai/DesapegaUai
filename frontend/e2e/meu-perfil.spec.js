// Meu perfil ("Crachá do vizinho"): o crachá com os selos e os botões, o anel "Perfil completo" com o que falta
// (foto, bio e o primeiro anúncio; o selo UFV é bônus e não entra na conta), os números em cartões e o estado de
// cada item da conta. Diego (1): com bio, vínculo acadêmico e anúncios, sem foto. Larissa (2): com bio, sem foto,
// sem anúncio e sem vínculo.
import { devices, expect, test } from '@playwright/test'
import { entrarComo, vigiarErros } from './ajuda.js'

test('o crachá mostra os selos e leva para editar e para o perfil público; o anel conta o que falta', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrarComo(page, 1)
  await page.goto('/perfil')
  const cracha = page.locator('.cracha')
  await expect(cracha.getByRole('heading', { level: 1 })).toHaveText('Diego Martins')
  // o vínculo acadêmico é o selo azul logo depois do nome (29/11): sem texto na tela, com o nome para o leitor de tela
  const selo = cracha.getByRole('heading', { level: 1 }).getByRole('img', { name: 'Vínculo acadêmico verificado' })
  await expect(selo).toBeVisible()
  await selo.hover()
  await expect(selo).toHaveAttribute('data-dica', 'Vínculo acadêmico verificado')
  // o Resumo da conta só aparece no computador (no celular essa coluna fica escondida, de propósito)
  if ((page.viewportSize()?.width ?? 1280) > 600) {
    await expect(page.getByRole('region', { name: 'Resumo da conta' }).getByRole('img', { name: 'Vínculo acadêmico verificado' })).toBeVisible()
  }
  await expect(cracha.getByRole('link', { name: 'Editar perfil' })).toHaveAttribute('href', '/perfil/editar')
  await expect(cracha.getByRole('link', { name: 'Ver meu perfil' })).toHaveAttribute('href', '/usuario/1')

  const completo = page.getByRole('region', { name: 'Perfil completo' })
  await expect(completo).toContainText('67%') // bio e anúncio sim, foto não
  await expect(completo.locator('.passos .feito')).toHaveCount(3) // bio, 1º anúncio e o selo (bônus)
  await expect(completo.getByRole('button', { name: 'Foto' })).toBeVisible()
  await expect(page.locator('.lk').filter({ hasText: 'Verificação de conta' }).locator('.estado')).toHaveText('Verificado')
  await expect(page.locator('.lk').filter({ hasText: 'Endereços' }).locator('.estado')).toHaveText('Em breve')
  // tocar em "Foto" abre as opções da foto
  await completo.getByRole('button', { name: 'Foto' }).click()
  await expect(page.getByRole('dialog', { name: 'Foto do perfil' })).toBeVisible()
  expect(erros).toEqual([])
})

test('"Ver meu perfil" mostra o perfil do jeito que os visitantes veem, com o caminho de volta', async ({ page }) => {
  const erros = vigiarErros(page)
  await entrarComo(page, 1)
  await page.goto('/perfil')
  await page.locator('.cracha').getByRole('link', { name: 'Ver meu perfil' }).click()
  // fica no perfil público (antes voltava sozinho para "Meu perfil")
  await expect(page).toHaveURL(/\/usuario\/1$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Diego Martins/)
  await expect(page.getByRole('heading', { level: 1 }).getByRole('img', { name: 'Vínculo acadêmico verificado' })).toBeVisible()
  await expect(page.getByRole('note')).toContainText('É assim que as outras pessoas veem o seu perfil')
  await expect(page.getByRole('region', { name: 'Avaliações recebidas' })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar para o meu perfil' }).click()
  await expect(page).toHaveURL(/\/perfil$/)
  expect(erros).toEqual([])
})

test('quem visita o perfil de outra pessoa não vê o aviso de "como os visitantes veem"', async ({ page }) => {
  await entrarComo(page, 2)
  await page.goto('/usuario/1')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Diego Martins/)
  await expect(page.getByText('É assim que as outras pessoas veem o seu perfil')).toHaveCount(0)
})

test('no celular: o que falta vira atalho, o selo UFV explica como ganhar e o Sair fica no fim', async ({ browser }) => {
  const contexto = await browser.newContext({ ...devices['Pixel 7'] })
  const page = await contexto.newPage()
  await entrarComo(page, 2)
  await page.goto('/perfil')
  const completo = page.getByRole('region', { name: 'Perfil completo' })
  await expect(completo).toContainText('33%')
  await expect(completo.getByRole('link', { name: '1º anúncio' })).toHaveAttribute('href', '/anunciar')
  await completo.getByRole('button', { name: 'Selo UFV' }).click()
  await expect(page.getByRole('status').getByText('Como ganhar o selo')).toBeVisible()
  await expect(page.locator('.lk').filter({ hasText: 'Verificação de conta' }).locator('.estado')).toHaveText('Ganhar selo')
  // os números em cartões, dois por linha
  const [primeiro, segundo, terceiro] = await page.locator('.kpi').evaluateAll((kpis) => kpis.map((k) => k.getBoundingClientRect().top))
  expect(Math.abs(primeiro - segundo)).toBeLessThan(2)
  expect(terceiro).toBeGreaterThan(primeiro + 40)
  await expect(page.getByRole('button', { name: 'Sair da conta' })).toBeVisible()
  await contexto.close()
})
