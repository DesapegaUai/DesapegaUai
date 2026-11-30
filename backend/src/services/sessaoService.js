// Proteção contra roubo de conta: sessões por aparelho, aviso de novo acesso, confirmação com o Google para o
// que é importante e bloqueio temporário por comportamento suspeito. Sem serviço pago: o aviso vai pelo sininho
// e pela notificação do celular que o site já tem.
import { OAuth2Client } from 'google-auth-library'
import { db } from '../config/db.js'
import { env } from '../config/env.js'
import * as sessaoModel from '../models/sessaoModel.js'
import * as usuarioModel from '../models/usuarioModel.js'
import * as repo from '../repositories/notificacaoRepository.js'
import { avisarUsuarios, derrubarConexoes } from '../socket.js'
import { resumoDoAparelho } from '../utils/aparelho.js'
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'
import { VALIDADE_DA_SESSAO_EM_SEGUNDOS, gravarCookieDeLogin, gravarCookieDoAparelho, lerAparelhoDoCookie } from '../utils/token.js'
import * as push from './pushService.js'

// depois de entrar ou de confirmar com o Google, o que é importante fica liberado por 10 minutos
export const CONFIRMACAO_VALE_SEGUNDOS = 10 * 60
// a credencial do Google usada para confirmar tem de ser de agora (não uma guardada de antes)
const CREDENCIAL_NOVA_SEGUNDOS = 5 * 60

// ---------------------------------------------------------------- Google

const clienteGoogle = new OAuth2Client()
const EMISSORES_DO_GOOGLE = ['accounts.google.com', 'https://accounts.google.com']

// O que o Google devolveu serve para entrar? Conta com id (sub), emitida pelo Google e e-mail verificado.
// (A assinatura, a validade e o client id do site já foram conferidos pelo verifyIdToken.)
export function validarDadosDoGoogle(dados) {
  if (!dados?.sub || !EMISSORES_DO_GOOGLE.includes(dados.iss)) {
    throw erroHttp(401, 'Não foi possível confirmar o login com o Google. Tente de novo.')
  }
  if (!dados.email || dados.email_verified !== true) {
    throw erroHttp(401, 'A conta Google precisa ter um e-mail verificado.')
  }
  return dados
}

export async function lerCredencialDoGoogle(credential) {
  if (!env.googleClientId) {
    throw erroHttp(503, 'Login com Google não configurado: falta o GOOGLE_CLIENT_ID no .env da API.')
  }
  if (typeof credential !== 'string' || credential.trim() === '') {
    throw erroHttp(400, 'Envie o campo credential com o token do Google.')
  }
  let dados
  try {
    // confere a assinatura do Google, a validade e se o token foi emitido para ESTE site (audience)
    const ticket = await clienteGoogle.verifyIdToken({ idToken: credential, audience: env.googleClientId })
    dados = ticket.getPayload()
  } catch {
    throw erroHttp(401, 'Não foi possível confirmar o login com o Google. Tente de novo.')
  }
  return validarDadosDoGoogle(dados)
}

// ---------------------------------------------------------------- bloqueio

const dataEHora = (valor) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(valor))

// conta bloqueada agora: 403 CONTA_BLOQUEADA com até quando e por quê (o login mostra a mensagem)
export async function exigirContaLiberada(usuarioId) {
  const bloqueio = await usuarioModel.bloqueioAtivo(usuarioId)
  if (!bloqueio) return
  const erro = erroHttp(403, `Sua conta está bloqueada até ${dataEHora(bloqueio.ate)} porque ${bloqueio.motivo}. Se acha que é engano, fale com a equipe em Ajuda > Fale conosco.`)
  erro.codigo = 'CONTA_BLOQUEADA'
  throw erro
}

// bloqueia por algumas horas (soma com o bloqueio que já existir), encerra todas as sessões e derruba o tempo real
export async function bloquearConta(usuarioId, { horas, motivo, origem }) {
  await db.query(
    `UPDATE usuario SET bloqueado_ate = GREATEST(COALESCE(bloqueado_ate, NOW()), NOW() + INTERVAL ? HOUR),
                        motivo_bloqueio = ?, versao_sessao = versao_sessao + 1
      WHERE id = ?`,
    [horas, motivo.slice(0, 200), usuarioId],
  )
  await encerrarSessoes(usuarioId, {}, 'bloqueio')
  derrubarConexoes({ usuarios: [usuarioId] })
  registrar('conta.bloqueada', { usuario_id: usuarioId, horas, origem })
}

export async function desbloquearConta(usuarioId) {
  const [resultado] = await db.query('UPDATE usuario SET bloqueado_ate = NULL, motivo_bloqueio = NULL WHERE id = ?', [usuarioId])
  await db.query('DELETE FROM ocorrencia_suspeita WHERE usuario_id = ?', [usuarioId])
  registrar('conta.desbloqueada', { usuario_id: usuarioId })
  return resultado.affectedRows > 0
}

// ---------------------------------------------------------------- sessões

// Entrou (Google ou teste): abre a sessão deste aparelho, grava os cookies e avisa se o aparelho é novo.
// Contas de exemplo do seed (google_id "teste-...") não recebem o aviso: entram dezenas de vezes nos testes.
export async function abrirSessao(req, res, usuarioId, { contaDeTeste = false } = {}) {
  await exigirContaLiberada(usuarioId)
  await sessaoModel.limparAntigas(usuarioId)
  const aparelhoId = lerAparelhoDoCookie(req.headers.cookie) ?? sessaoModel.novaChave()
  const aparelho = resumoDoAparelho(req.headers['user-agent']).nome
  const { contaJaTeveLogin, aparelhoConhecido } = await sessaoModel.historicoDoAparelho(usuarioId, aparelhoId)
  const versao = await usuarioModel.versaoDaSessao(usuarioId)
  const sessao = await sessaoModel.criar({ usuarioId, aparelhoId, aparelho, validadeEmSegundos: VALIDADE_DA_SESSAO_EM_SEGUNDOS })
  gravarCookieDeLogin(res, usuarioId, versao, sessao.chave)
  gravarCookieDoAparelho(res, aparelhoId)
  const aparelhoNovo = contaJaTeveLogin && !aparelhoConhecido
  registrar('auth.sessao_aberta', { usuario_id: usuarioId, sessao_id: sessao.id, aparelho, aparelho_novo: aparelhoNovo })
  if (aparelhoNovo && !contaDeTeste) await avisarSobreAcesso(usuarioId, 'novo_acesso', aparelho)
  return sessao
}

// encerra (uma, as outras ou todas), apaga a notificação no celular dessas sessões e derruba o tempo real delas
export async function encerrarSessoes(usuarioId, quais, motivo) {
  const ids = await sessaoModel.encerrar(usuarioId, quais, motivo)
  if (!ids.length) return ids
  await repo.apagarInscricoesDasSessoes(usuarioId, ids)
  derrubarConexoes({ sessoes: ids })
  registrar('auth.sessoes_encerradas', { usuario_id: usuarioId, quantas: ids.length, motivo })
  return ids
}

// o cookie apareceu em outro navegador e outro sistema: provável cookie copiado. A sessão cai e a pessoa é avisada.
export async function encerrarSessaoSuspeita(usuarioId, sessao, userAgent) {
  await encerrarSessoes(usuarioId, { id: sessao.id }, 'suspeita')
  await avisarSobreAcesso(usuarioId, 'acesso_suspeito', resumoDoAparelho(userAgent).nome, sessao.aparelho)
}

const TEXTOS_DO_AVISO = {
  novo_acesso: (aparelho, quando) => ({
    titulo: 'Novo acesso à sua conta',
    texto: `${aparelho}, ${quando}. Foi você? Se não foi, encerre esse aparelho em Perfil > Segurança da conta.`,
  }),
  acesso_suspeito: (aparelho, quando, original) => ({
    titulo: 'Bloqueamos um acesso suspeito',
    texto: `O login do ${original} apareceu num ${aparelho}, ${quando}, e foi encerrado. Se não foi você, confira os aparelhos em Perfil > Segurança da conta.`,
  }),
}

// sininho + notificação no celular (aviso de segurança vai mesmo para quem desligou os outros avisos)
async function avisarSobreAcesso(usuarioId, tipo, aparelho, original = null) {
  try {
    const { titulo, texto } = TEXTOS_DO_AVISO[tipo](aparelho, dataEHora(Date.now()), original)
    const aviso = await repo.criarAviso({ usuarioId, tipo, titulo, texto: texto.slice(0, 255) })
    avisarUsuarios([usuarioId], 'nova_notificacao', aviso)
    await push.enviarPara([usuarioId], { titulo, texto: texto.slice(0, 255), url: '/perfil#aparelhos', tag: `seguranca-${aviso.id}` }).catch(() => {})
  } catch (erro) {
    console.error('Não foi possível avisar sobre o acesso:', erro.message)
  }
}

// Confirma que é a dona da conta (Google de novo, agora) e libera o que é importante por 10 minutos nesta sessão.
// Nas contas de exemplo, fora da produção, vale { teste: true } (o mesmo limite do login de teste).
export async function confirmarIdentidade(usuarioId, sessaoId, corpo) {
  const conta = await usuarioModel.buscarGoogleId(usuarioId)
  if (!conta) throw erroHttp(401, 'Faça login para continuar.')
  const deTeste = conta.google_id.startsWith('teste-')
  if (corpo?.teste === true && env.permitirLoginTeste && deTeste) {
    await sessaoModel.marcarConfirmada(sessaoId)
    return
  }
  const dados = await lerCredencialDoGoogle(corpo?.credential)
  if (dados.sub !== conta.google_id) {
    registrar('auth.confirmacao_recusada', { usuario_id: usuarioId, motivo: 'outra_conta' })
    throw erroHttp(403, 'Essa não é a conta Google deste perfil. Escolha a mesma conta com que você entrou.')
  }
  if (!Number.isFinite(dados.iat) || Date.now() / 1000 - dados.iat > CREDENCIAL_NOVA_SEGUNDOS) {
    throw erroHttp(401, 'A confirmação demorou demais. Tente de novo.')
  }
  await sessaoModel.marcarConfirmada(sessaoId)
  registrar('auth.identidade_confirmada', { usuario_id: usuarioId })
}

// para o que é importante (excluir a conta, trocar o telefone, encerrar aparelhos): pede o Google de novo
// se a última confirmação (ou o login) foi há mais de 10 minutos
export function exigirConfirmacaoRecente(req) {
  if ((req.usuario?.confirmadaHaSegundos ?? Infinity) <= CONFIRMACAO_VALE_SEGUNDOS) return
  const erro = erroHttp(403, 'Para sua segurança, confirme que é você entrando com o Google de novo.')
  erro.codigo = 'CONFIRMACAO_NECESSARIA'
  throw erro
}
