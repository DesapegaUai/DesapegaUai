import * as sessaoModel from '../models/sessaoModel.js'
import { encerrarSessaoSuspeita } from '../services/sessaoService.js'
import { trocouDeAparelho } from '../utils/aparelho.js'
import { erroHttp } from '../utils/erroHttp.js'
import { apagarCookieDeLogin, lerToken, lerTokenDoCookie } from '../utils/token.js'

// Dono do cookie. O token tem que ser verdadeiro (assinatura e validade) e apontar para uma sessão aberta no
// banco, da mesma conta, com a mesma versão e com a conta sem bloqueio. Sair da conta, encerrar o aparelho em
// "Segurança da conta" ou o bloqueio fecham a sessão, e o cookie (até uma cópia dele) para de valer na hora.
// Se o cookie aparece em outro navegador E outro sistema, a sessão cai e a pessoa é avisada (cookie copiado).
// Devolve { usuarioId, sessaoId, expiraEm, confirmadaHaSegundos } ou null.
// No Socket.IO: sessaoDoCookie(socket.handshake.headers.cookie, socket.handshake.headers['user-agent'])
export async function sessaoDoCookie(cabecalhoCookie, userAgent) {
  const token = lerToken(lerTokenDoCookie(cabecalhoCookie))
  if (!token?.sessao) return null // token de antes das sessões (ou forjado sem sessão): não vale
  const sessao = await sessaoModel.buscarAberta(token.usuarioId, token.sessao)
  if (!sessao || sessao.bloqueada || sessao.versao_sessao !== token.versao) return null
  if (trocouDeAparelho(sessao.aparelho, userAgent)) {
    await encerrarSessaoSuspeita(token.usuarioId, sessao, userAgent)
    return null
  }
  // último uso para a lista de aparelhos (no máximo uma gravação por minuto)
  if (sessao.segundos_sem_uso >= 60) sessaoModel.marcarUso(sessao.id).catch(() => {})
  return {
    usuarioId: token.usuarioId,
    sessaoId: sessao.id,
    expiraEm: new Date(sessao.expira_em),
    confirmadaHaSegundos: Number(sessao.segundos_desde_confirmacao),
  }
}

export const usuarioDoCookie = async (cabecalhoCookie, userAgent) => (await sessaoDoCookie(cabecalhoCookie, userAgent))?.usuarioId ?? null

const paraRequisicao = (sessao) => ({ id: sessao.usuarioId, sessaoId: sessao.sessaoId, confirmadaHaSegundos: sessao.confirmadaHaSegundos })

// sem login, responde 401; com login, o id fica em req.usuario.id (e a sessão em req.usuario.sessaoId)
export async function exigirLogin(req, res, next) {
  const sessao = await sessaoDoCookie(req.headers.cookie, req.headers['user-agent'])
  if (!sessao) {
    // token de uma sessão encerrada, de uma conta que não existe mais ou bloqueada
    if (lerTokenDoCookie(req.headers.cookie)) apagarCookieDeLogin(res)
    throw erroHttp(401, 'Faça login para continuar.')
  }
  req.usuario = paraRequisicao(sessao)
  next()
}

// login opcional: sem login, req.usuario fica null
export async function identificarUsuario(req, res, next) {
  const sessao = await sessaoDoCookie(req.headers.cookie, req.headers['user-agent'])
  req.usuario = sessao ? paraRequisicao(sessao) : null
  next()
}
