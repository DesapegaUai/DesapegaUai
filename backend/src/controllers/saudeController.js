import { db } from '../config/db.js'
import { env } from '../config/env.js'

// GET /api/saude
export async function verificar(req, res) {
  try {
    await db.query('SELECT 1')
    res.json({ api: 'ok', banco: 'ok' })
  } catch (erro) {
    // o motivo (código do erro do banco) ajuda no computador de quem desenvolve; no site publicado a rota é
    // aberta a qualquer pessoa, então ele fica só no log do servidor
    if (env.producao) console.error('[GET /api/saude] banco sem conexão:', erro.code ?? erro.message)
    res.status(503).json({ api: 'ok', banco: 'sem conexão', ...(env.producao ? {} : { motivo: erro.code ?? erro.message }) })
  }
}
