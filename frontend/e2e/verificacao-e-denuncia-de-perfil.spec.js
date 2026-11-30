// Verificação de posse e denunciar perfil (29/11, prévias da parte 2 e da parte 3, opção A).
// - Verificação: as contas do seed ficam fora da análise automática de risco, então o teste põe o anúncio em
//   'verificacao' direto no banco de conferência (como a análise faria) e segue o caminho da pessoa: Meus anúncios
//   mostra o código, a janela recusa a foto que já está num anúncio e a foto nova põe o anúncio no ar.
// - Denunciar perfil: pelo crachá do perfil público, uma vez por pessoa; no próprio perfil não aparece; sem login
//   leva para a tela de entrar; no celular fica só a bolinha com a bandeira.
import { Buffer } from 'node:buffer'
import { createRequire } from 'node:module'
import path from 'node:path'
import { devices, expect, test } from '@playwright/test'
import { bancoDosTestes, entrarComo, semMapaDaInternet, vigiarErros } from './ajuda.js'

// Foto com desenho (retângulos em lugares sorteados): cada uma tem a sua "impressão" no servidor. A FOTO_PNG dos
// outros testes é lisa, e foto lisa não tem impressão (nunca conta como repetida).
const sharp = createRequire(path.resolve('../backend/package.json'))('sharp')
async function fotoUnica() {
  const sorteio = (maximo) => Math.floor(Math.random() * maximo)
  const formas = Array.from({ length: 14 }, () => {
    const tom = sorteio(255)
    return `<rect x="${sorteio(300)}" y="${sorteio(220)}" width="${20 + sorteio(120)}" height="${20 + sorteio(90)}" fill="rgb(${tom},${255 - tom},${(tom * 7) % 255})"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#fff"/>${formas}</svg>`
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer()
}

// recusas esperadas (foto repetida) aparecem no console como "status of 400": não são erro do site
const semRecusas = (erros) => erros.filter((erro) => !/status of 40[09]/.test(erro))

test.describe('Verificação de posse', () => {
  test('anúncio em verificação: Meus anúncios mostra o código; a foto repetida é recusada; a foto nova põe o anúncio no ar', async ({ page }) => {
    const erros = vigiarErros(page)
    await semMapaDaInternet(page)
    await entrarComo(page, 3)
    const banco = await bancoDosTestes()
    const titulo = `Celular da verificação E2E ${Date.now()}`
    const fotoDoAnuncio = await fotoUnica()
    const criado = await page.request.post('/api/anuncios', {
      multipart: {
        titulo, preco: '900', categoria_id: '1', subcategoria_id: '1', bairro_id: '1', condicao: 'usado', forma_entrega: 'retirada',
        descricao: 'Em bom estado, conferido antes de anunciar.', declaracao_posse: 'true',
        fotos: { name: 'celular.jpg', mimeType: 'image/jpeg', buffer: fotoDoAnuncio },
      },
    })
    expect(criado.status(), await criado.text()).toBe(201)
    const { id } = await criado.json()
    try {
      // o que a análise de risco faria com um sinal (preço muito abaixo dos parecidos)
      await banco.query("UPDATE anuncio SET status = 'verificacao' WHERE id = ?", [id])
      await banco.query("INSERT INTO analise_risco (anuncio_id, sinais, codigo, expira_em) VALUES (?, 'preco_muito_baixo', 'DU-4827', NOW() + INTERVAL 7 DAY)", [id])

      await page.goto('/meus-anuncios')
      const cartao = page.locator('.ma-item').filter({ hasText: titulo })
      await expect(cartao.locator('.ma-tag')).toHaveText('Aguardando verificação')
      await expect(cartao.getByRole('note')).toContainText('DU-4827')
      // o anúncio não está no ar: quem não é a dona não acha
      const deFora = await page.context().request.get(`/api/anuncios/${id}`, { headers: { Cookie: '' } })
      expect(deFora.status()).toBe(404)

      // "Fazer depois" fecha sem mudar nada
      await cartao.getByRole('button', { name: 'Enviar foto de verificação' }).click()
      const janela = page.getByRole('dialog', { name: 'Falta 1 passo para o seu anúncio ir ao ar' })
      await expect(janela).toContainText('DU-4827')
      await expect(janela).toContainText('o preço está muito abaixo do de anúncios parecidos')
      await expect(janela.locator('.vp-passos li')).toHaveCount(3)
      await janela.getByRole('button', { name: 'Fazer depois' }).click()
      await expect(janela).toBeHidden()

      // 1) a mesma foto do anúncio: recusada, a mensagem aparece embaixo da foto
      await cartao.getByRole('button', { name: 'Enviar foto de verificação' }).click()
      await janela.locator('input[type="file"]').setInputFiles({ name: 'repetida.jpg', mimeType: 'image/jpeg', buffer: fotoDoAnuncio })
      await expect(janela.getByRole('img', { name: 'A foto que você escolheu para a verificação' })).toBeVisible()
      await janela.getByRole('button', { name: 'Enviar foto' }).click()
      await expect(janela.getByRole('alert')).toContainText('Essa foto já está num anúncio')
      expect((await (await page.request.get(`/api/anuncios/${id}`)).json()).status).toBe('verificacao')

      // 2) foto nova (o produto com o papel do código): o anúncio vai ao ar e a evidência fica guardada
      await janela.locator('input[type="file"]').setInputFiles({ name: 'com-o-codigo.jpg', mimeType: 'image/jpeg', buffer: await fotoUnica() })
      await janela.getByRole('button', { name: 'Enviar foto' }).click()
      const pronto = page.getByRole('dialog', { name: 'Foto recebida!' })
      await expect(pronto).toContainText('Seu anúncio está no ar')
      expect((await (await page.request.get(`/api/anuncios/${id}`)).json()).status).toBe('ativo')
      const [[analise]] = await banco.query('SELECT situacao, evidencia FROM analise_risco WHERE anuncio_id = ? ORDER BY id DESC LIMIT 1', [id])
      expect(analise.situacao).not.toBe('pendente')
      expect(analise.evidencia).toBeTruthy()

      // fechou: a lista recarrega e o cartão volta a "Disponível"
      await pronto.getByRole('button', { name: 'Fechar' }).click()
      await expect(cartao.locator('.ma-tag')).toHaveText('Disponível')
      await expect(cartao.getByRole('button', { name: 'Enviar foto de verificação' })).toHaveCount(0)
    } finally {
      await page.request.delete(`/api/anuncios/${id}`)
      await banco.end()
    }
    expect(semRecusas(erros)).toEqual([])
  })
})

test.describe('Denunciar perfil', () => {
  test('pelo crachá do perfil público: escolhe o motivo e envia; vira "Denunciado"; no próprio perfil não aparece; sem login vai para entrar', async ({ page, browser }) => {
    const erros = vigiarErros(page)
    await semMapaDaInternet(page)
    const banco = await bancoDosTestes()
    const limpar = () => banco.query('DELETE FROM denuncia WHERE denunciante_id = 2 AND denunciado_id = 1 AND conversa_id IS NULL')
    await limpar() // de uma rodada anterior
    try {
      // sem login: Denunciar leva para a tela de entrar
      const visitante = await browser.newContext()
      const deFora = await visitante.newPage()
      await semMapaDaInternet(deFora)
      await deFora.goto('/usuario/1')
      await deFora.getByRole('button', { name: 'Denunciar Diego' }).click()
      await expect(deFora).toHaveURL(/\/entrar/)
      await visitante.close()

      // no próprio perfil (Ver meu perfil) o botão não aparece
      await entrarComo(page, 1)
      await page.goto('/usuario/1')
      await expect(page.getByRole('note')).toContainText('É assim que as outras pessoas veem o seu perfil')
      await expect(page.locator('.pub-denunciar')).toHaveCount(0)

      // Larissa denuncia o Diego
      await entrarComo(page, 2)
      await page.goto('/usuario/1')
      const cracha = page.getByRole('region', { name: 'Perfil de Diego Martins' })
      const botao = cracha.getByRole('button', { name: 'Denunciar Diego' })
      await expect(botao).toHaveText('Denunciar')
      await botao.click()
      const janela = page.getByRole('dialog', { name: 'Denunciar Diego' })
      await expect(janela.getByRole('radio')).toHaveCount(5)
      await expect(janela.getByRole('button', { name: 'Enviar denúncia' })).toBeDisabled()
      // "Outro motivo" pede o texto
      await janela.getByText('Outro motivo').click()
      await expect(janela.getByRole('button', { name: 'Enviar denúncia' })).toBeDisabled()
      await janela.getByText('Perfil falso').click()
      await janela.getByRole('textbox').fill('Usa a foto e o nome de outra pessoa.')
      await janela.getByRole('button', { name: 'Enviar denúncia' }).click()
      await expect(janela).toBeHidden()
      await expect(page.getByRole('status').getByText('Denúncia enviada')).toBeVisible()
      const feita = cracha.getByRole('button', { name: 'Denunciado: você já denunciou Diego' })
      await expect(feita).toHaveText('Denunciado')

      const [[denuncia]] = await banco.query('SELECT motivo, descricao FROM denuncia WHERE denunciante_id = 2 AND denunciado_id = 1 AND conversa_id IS NULL')
      expect(denuncia).toEqual({ motivo: 'perfil_falso', descricao: 'Usa a foto e o nome de outra pessoa.' })

      // depois de recarregar continua "Denunciado"; abrir mostra que já denunciou
      await page.reload()
      await expect(feita).toBeVisible()
      await feita.click()
      const enviada = page.getByRole('dialog', { name: 'Denúncia enviada' })
      await expect(enviada).toContainText('Você já denunciou este perfil (perfil falso)')
      await enviada.getByRole('button', { name: 'Entendi' }).click()
      await expect(enviada).toBeHidden()

      // no celular fica só a bolinha com a bandeira (o nome continua para o leitor de tela)
      const celular = await browser.newContext({ ...devices['Pixel 7'] })
      const noCelular = await celular.newPage()
      await semMapaDaInternet(noCelular)
      await entrarComo(noCelular, 3)
      await noCelular.goto('/usuario/1')
      const bolinha = noCelular.getByRole('button', { name: 'Denunciar Diego' })
      await expect(bolinha).toBeVisible()
      await expect(bolinha.locator('.pub-denunciar-nome')).toBeHidden()
      await celular.close()
    } finally {
      await limpar()
      await banco.end()
    }
    expect(erros).toEqual([])
  })
})
