// Fotos dos anúncios (/api/uploads/anuncios/<id>/...). O anúncio no ar (ativo, reservado, vendido) tem as fotos
// públicas, como sempre. O que não está no ar (rascunho, em análise por denúncias, esperando a verificação de
// posse) só abre para a dona, pela sessão do cookie: o nome aleatório do arquivo não é prova de que pode ver.
// Anúncio que não existe mais: 404 (foto que sobrou no disco não abre).
// O endereço tem de vir exatamente no formato das fotos: o servidor de arquivos decodifica %xx e junta barras
// antes de abrir o arquivo, então "/anuncios/%31%32/..." ou "/anuncios//12/..." seriam outro caminho para a
// mesma foto e passariam por fora desta checagem. Qualquer coisa diferente do formato dá 404.
import path from 'node:path'
import { db } from '../config/db.js'
import { STATUS_SO_DO_DONO } from '../models/anuncioModel.js'
import { erroHttp } from '../utils/erroHttp.js'
import { usuarioDoCookie } from './autenticacao.js'

// só o "está no ar" fica guardado (30 s): o que está fora do ar é conferido toda vez
const noAr = new Map()
const GUARDAR_MS = 30_000
const FOTO_DE_ANUNCIO = /^\/anuncios\/(\d+)\/[A-Za-z0-9_-]+-(?:400|800|1600)\.webp$/

function caminhoNormalizado(cru) {
  try {
    return path.posix.normalize(decodeURIComponent(cru)).replace(/\/{2,}/g, '/')
  } catch {
    return null // %xx quebrado
  }
}

export async function protegerFotosDeAnuncioFora(req, res, next) {
  const normal = caminhoNormalizado(req.path)
  if (normal === null) return next(erroHttp(404, 'Foto não encontrada.'))
  // fora da pasta dos anúncios (fotos de perfil): segue como antes (Windows: a pasta não liga para maiúscula)
  if (!/^\/anuncios(?:\/|$)/i.test(normal)) return next()
  const m = req.path.match(FOTO_DE_ANUNCIO)
  if (!m || normal !== req.path) return next(erroHttp(404, 'Foto não encontrada.'))
  const id = Number(m[1])
  try {
    if ((noAr.get(id) ?? 0) > Date.now()) return next()
    const [[anuncio]] = await db.query('SELECT usuario_id, status FROM anuncio WHERE id = ?', [id])
    if (!anuncio) throw erroHttp(404, 'Foto não encontrada.')
    if (!STATUS_SO_DO_DONO.includes(anuncio.status)) {
      noAr.set(id, Date.now() + GUARDAR_MS)
      if (noAr.size > 5000) noAr.clear()
      return next()
    }
    const usuarioId = await usuarioDoCookie(req.headers.cookie, req.headers['user-agent'])
    if (usuarioId !== anuncio.usuario_id) throw erroHttp(404, 'Foto não encontrada.')
    // a da dona não fica guardada em cache compartilhado
    res.set('Cache-Control', 'private, no-store')
    res.locals.fotoPrivada = true
    next()
  } catch (erro) {
    next(erro)
  }
}

// o anúncio saiu do ar (denúncias, verificação): a foto deixa de abrir para os outros na hora
export function esquecerFotosNoAr(anuncioId) {
  noAr.delete(Number(anuncioId))
}
