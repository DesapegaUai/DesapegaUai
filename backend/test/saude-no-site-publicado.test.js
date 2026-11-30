// No site publicado a rota de saúde é aberta a qualquer pessoa: com o banco fora ela avisa (503), mas o
// motivo (o código do erro do banco) fica só no log do servidor. No computador de quem desenvolve ele aparece.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'

process.env.NODE_ENV = 'production'
process.env.DB_HOST = '127.0.0.1'
process.env.DB_PORT = '1' // porta sem MySQL: toda conexão é recusada
const { app } = await import('../src/app.js')
const { db } = await import('../src/config/db.js')

const servidor = await new Promise((pronto) => {
  const s = app.listen(0, '127.0.0.1', () => pronto(s))
})
const base = `http://127.0.0.1:${servidor.address().port}/api`

after(async () => {
  servidor.closeAllConnections()
  servidor.close()
  await db.end().catch(() => {})
})

test('com o banco fora, a rota de saúde publicada avisa sem contar o erro do banco', async () => {
  const erroOriginal = console.error
  const noLog = []
  console.error = (...partes) => noLog.push(partes.join(' '))
  try {
    const r = await fetch(`${base}/saude`)
    assert.equal(r.status, 503)
    assert.deepEqual(await r.json(), { api: 'ok', banco: 'sem conexão' })
    assert.ok(noLog.some((linha) => linha.includes('banco sem conexão')), 'o motivo fica no log do servidor')
  } finally {
    console.error = erroOriginal
  }
})
