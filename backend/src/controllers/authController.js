import { env } from '../config/env.js'
import * as sessaoModel from '../models/sessaoModel.js'
import * as notificacaoRepository from '../repositories/notificacaoRepository.js'
import * as usuarioModel from '../models/usuarioModel.js'
import {
  abrirSessao, confirmarIdentidade, encerrarSessoes, exigirConfirmacaoRecente, exigirContaLiberada, lerCredencialDoGoogle,
} from '../services/sessaoService.js'
import { avisarUsuarios, registrarAcessoAgora } from '../socket.js'
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'
import { apagarCookieDeLogin } from '../utils/token.js'
import { lerId } from '../utils/validacao.js'

async function avisarNovoAcesso(usuarioId) {
  avisarUsuarios([usuarioId], 'ultimo_acesso_atualizado', await usuarioModel.buscarUltimoAcesso(usuarioId))
}

// POST /api/auth/google
// O token do Google é conferido no servidor (assinatura, validade, client id do site, emissor e e-mail
// verificado). A conta é achada pelo "sub" do Google, nunca pelo e-mail. Conta bloqueada não entra.
export async function entrarComGoogle(req, res) {
  const dadosGoogle = await lerCredencialDoGoogle(req.body?.credential)

  const foto = dadosGoogle.picture
  const fotoUrl = typeof foto === 'string' && foto.length <= 500 ? foto : null
  const usuario = await usuarioModel.entrarComGoogle({
    googleId: dadosGoogle.sub,
    nome: (dadosGoogle.name || dadosGoogle.email.split('@')[0]).slice(0, 120),
    email: dadosGoogle.email,
    fotoUrl,
  })

  await abrirSessao(req, res, usuario.id)
  await avisarNovoAcesso(usuario.id)
  registrar('auth.login', { usuario_id: usuario.id, metodo: 'google' })
  res.json({ usuario })
}

// GET /api/auth/sessao: o front chama ao abrir o site: conta como acesso (no máximo 1 por minuto)
export async function sessao(req, res) {
  if (!req.usuario) return res.json({ usuario: null })

  const usuario = await usuarioModel.buscarPorId(req.usuario.id)
  if (!usuario) {
    apagarCookieDeLogin(res) // usuário não existe mais no banco
    return res.json({ usuario: null })
  }
  await registrarAcessoAgora(usuario.id)
  res.json({ usuario })
}

// POST /api/auth/logout: { push_endpoint } opcional: este aparelho para de receber push
// Encerra a sessão deste aparelho: o cookie de antes (e qualquer cópia dele) para de valer, e o tempo real
// dele cai. Os outros aparelhos continuam conectados (para sair de todos: DELETE /api/auth/sessoes).
export async function sair(req, res) {
  const endpoint = req.body?.push_endpoint
  if (req.usuario && typeof endpoint === 'string' && endpoint) {
    await notificacaoRepository.apagarInscricao(req.usuario.id, endpoint)
  }
  if (req.usuario) {
    await encerrarSessoes(req.usuario.id, { id: req.usuario.sessaoId }, 'saiu')
    registrar('auth.logout', { usuario_id: req.usuario.id })
  }
  apagarCookieDeLogin(res)
  res.status(204).end()
}

// GET /api/auth/sessoes: os aparelhos conectados nesta conta (este primeiro)
export async function listarSessoes(req, res) {
  res.json({ sessoes: await sessaoModel.listarAbertas(req.usuario.id, req.usuario.sessaoId) })
}

// DELETE /api/auth/sessoes/:id: encerra um aparelho (pede a confirmação com o Google se faz tempo)
export async function encerrarSessao(req, res) {
  const id = lerId(req.params.id, 'id da sessão')
  if (id === req.usuario.sessaoId) {
    throw erroHttp(400, 'Este é o aparelho que você está usando agora. Para sair dele, use Sair da conta.')
  }
  exigirConfirmacaoRecente(req)
  // o usuario_id vai na consulta: a sessão de outra conta dá 404, como se não existisse
  const encerradas = await encerrarSessoes(req.usuario.id, { id }, 'encerrada')
  if (!encerradas.length) throw erroHttp(404, 'Esse aparelho não está mais conectado.')
  res.status(204).end()
}

// DELETE /api/auth/sessoes: encerra todos os outros aparelhos (este continua)
export async function encerrarOutrasSessoes(req, res) {
  exigirConfirmacaoRecente(req)
  const encerradas = await encerrarSessoes(req.usuario.id, { exceto: req.usuario.sessaoId }, 'outras')
  res.json({ encerradas: encerradas.length })
}

// POST /api/auth/confirmar  { credential }: o Google de novo, com a mesma conta, libera por 10 minutos
// excluir a conta, trocar o telefone e encerrar aparelhos (só nesta sessão)
export async function confirmar(req, res) {
  await confirmarIdentidade(req.usuario.id, req.usuario.sessaoId, req.body)
  res.status(204).end()
}

// POST /api/auth/teste (desligada, responde 404 como se nem existisse)
export async function entrarTeste(req, res) {
  if (!env.permitirLoginTeste) {
    throw erroHttp(404, `Rota não encontrada: ${req.method} ${req.originalUrl}`)
  }

  const usuarioId = lerId(req.body?.usuario_id, 'usuario_id')
  const usuario = await usuarioModel.buscarUsuarioDeTeste(usuarioId)
  if (!usuario) {
    throw erroHttp(404, 'Usuário de teste não encontrado. Use 1, 2 ou 3, e confira se rodou o npm run banco.')
  }

  await exigirContaLiberada(usuario.id)
  await usuarioModel.registrarAcesso(usuario.id)
  await abrirSessao(req, res, usuario.id, { contaDeTeste: true })
  await avisarNovoAcesso(usuario.id)
  res.json({ usuario })
}
