// Cookie "token" com um JWT de 7 dias (httpOnly, sameSite lax e, em produção, só por HTTPS).
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

const NOME_DO_COOKIE = 'token'
const VALIDADE_EM_SEGUNDOS = 7 * 24 * 60 * 60

// sem um segredo forte daria para forjar login, então a API nem sobe
if (env.jwtSegredo.length < 32) {
  throw new Error(
    'Falta o JWT_SEGREDO no backend/.env (mínimo de 32 caracteres). Gere um com:\n' +
      `  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
  )
}

export const VALIDADE_DA_SESSAO_EM_SEGUNDOS = VALIDADE_EM_SEGUNDOS
const CHAVE_DA_SESSAO = /^[0-9a-f]{32}$/

// "v" é a versão das sessões da conta (usuario.versao_sessao) na hora do login; "sid" é a chave da sessão
// (tabela sessao): sem uma sessão aberta no banco, o token não vale, mesmo com a assinatura certa
export function gerarToken(usuarioId, versao = 0, sessao = null) {
  return jwt.sign({ v: versao, ...(sessao ? { sid: sessao } : {}) }, env.jwtSegredo, {
    subject: String(usuarioId),
    expiresIn: VALIDADE_EM_SEGUNDOS,
    algorithm: 'HS256',
  })
}

// devolve { usuarioId, versao, sessao }, ou null se o token faltar, for falso ou tiver vencido
export function lerToken(token) {
  if (typeof token !== 'string' || token === '') return null
  try {
    const { sub, v, sid } = jwt.verify(token, env.jwtSegredo, { algorithms: ['HS256'] }) // recusa token sem assinatura
    const id = Number(sub)
    const versao = Number(v ?? 0) // token de antes da versão vale como versão 0
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(versao) || versao < 0) return null
    return { usuarioId: id, versao, sessao: typeof sid === 'string' && CHAVE_DA_SESSAO.test(sid) ? sid : null }
  } catch {
    return null
  }
}

// só o id do usuário (a assinatura e a validade); se a sessão ainda vale, quem confere é o autenticacao.js
export const verificarToken = (token) => lerToken(token)?.usuarioId ?? null

export function lerCookie(cabecalhoCookie, nome) {
  if (typeof cabecalhoCookie !== 'string') return null
  for (const parte of cabecalhoCookie.split(';')) {
    const igual = parte.indexOf('=')
    if (igual !== -1 && parte.slice(0, igual).trim() === nome) {
      return parte.slice(igual + 1).trim() || null
    }
  }
  return null
}

// no Socket.IO: lerTokenDoCookie(socket.handshake.headers.cookie)
export const lerTokenDoCookie = (cabecalhoCookie) => lerCookie(cabecalhoCookie, NOME_DO_COOKIE)

const OPCOES_DO_COOKIE = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.producao,
  path: '/',
}

export function gravarCookieDeLogin(res, usuarioId, versao, sessao) {
  res.cookie(NOME_DO_COOKIE, gerarToken(usuarioId, versao, sessao), {
    ...OPCOES_DO_COOKIE,
    maxAge: VALIDADE_EM_SEGUNDOS * 1000,
  })
}

export function apagarCookieDeLogin(res) {
  res.clearCookie(NOME_DO_COOKIE, OPCOES_DO_COOKIE)
}

// Cookie "aparelho": um número aleatório que fica no navegador (400 dias, o máximo do Chrome) e não diz
// nada sobre a pessoa. Serve para reconhecer o aparelho no próximo login (aviso de novo acesso).
const NOME_DO_COOKIE_DO_APARELHO = 'aparelho'
export function lerAparelhoDoCookie(cabecalhoCookie) {
  const valor = lerCookie(cabecalhoCookie, NOME_DO_COOKIE_DO_APARELHO)
  return valor && CHAVE_DA_SESSAO.test(valor) ? valor : null
}
export function gravarCookieDoAparelho(res, aparelhoId) {
  res.cookie(NOME_DO_COOKIE_DO_APARELHO, aparelhoId, { ...OPCOES_DO_COOKIE, maxAge: 400 * 24 * 60 * 60 * 1000 })
}
