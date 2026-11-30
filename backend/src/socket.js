// Tempo real (Socket.IO em /api/socket.io).
// - Visitante: conecta sem login e só recebe o feed público (anúncio publicado, alterado, removido).
// - Logado: entra na sala usuario:<id> e recebe mensagens, leituras, "digitando", avisos do
//   sininho, avaliações e atualizações do perfil. A localização das pessoas nunca passa por aqui.
import { Server } from 'socket.io'
import { env } from './config/env.js'
import { listarParceirosDeConversa, marcarComoLidas, participantesDaConversa, salvarMensagem, marcarComoEntregues } from './models/mensagemModel.js'
import * as usuarioModel from './models/usuarioModel.js'
import { avisarMensagemNova } from './services/notificacaoService.js'
import { registrar } from './utils/log.js'
import { sessaoDoCookie } from './middlewares/autenticacao.js'
import * as sessaoModel from './models/sessaoModel.js'
import { anotarRecusa } from './services/comportamentoSuspeito.js'
import { lerId } from './utils/validacao.js'

let io = null
const conexoesPorUsuario = new Map() // id -> quantas abas/aparelhos conectados
const ultimoRegistroDeAcesso = new Map() // id -> ms do último UPDATE de ultimo_acesso
const REGISTRO_DE_ACESSO_MS = 60 * 1000

export const estaOnline = (usuarioId) => (conexoesPorUsuario.get(Number(usuarioId)) ?? 0) > 0

// a pessoa está olhando o site agora (alguma aba dela está na tela)? Quem está não recebe a
// notificação de mensagem no aparelho, porque a mensagem já aparece no site
export function estaComOSiteNaTela(usuarioId) {
  const sala = io?.sockets.adapter.rooms.get(`usuario:${usuarioId}`)
  if (!sala) return false
  for (const id of sala) if (io.sockets.sockets.get(id)?.data.naTela) return true
  return false
}

// limite simples por conexão: no máximo `maximo` eventos a cada `janelaMs`
function criarLimitador(maximo, janelaMs) {
  let inicio = Date.now()
  let contagem = 0
  return () => {
    const agora = Date.now()
    if (agora - inicio > janelaMs) { inicio = agora; contagem = 0 }
    contagem++
    return contagem <= maximo
  }
}

// Limite por pessoa: todas as abas e aparelhos dela contam juntos. Só com o limite por conexão, bastava abrir
// várias conexões para mandar muito mais mensagens do que o limite (10 conexões mandavam 200 em 10 segundos).
// A contagem não zera quando a pessoa desconecta: sair e entrar de novo não libera outra leva.
const janelasPorPessoa = new Map() // "mensagem:12" -> { inicio, contagem, janelaMs }
function dentroDoLimite(tipo, usuarioId, maximo, janelaMs) {
  const chave = `${tipo}:${usuarioId}`
  const agora = Date.now()
  let janela = janelasPorPessoa.get(chave)
  if (!janela || agora - janela.inicio > janelaMs) {
    janela = { inicio: agora, contagem: 0, janelaMs }
    janelasPorPessoa.set(chave, janela)
  }
  janela.contagem++
  return janela.contagem <= maximo
}
/** Só nos testes: zera a contagem do limite por pessoa (cada teste começa com a contagem limpa). */
export function zerarLimitesDoTempoReal() {
  if (env.emTeste) janelasPorPessoa.clear()
}
// faxina: de minuto em minuto saem as contagens que já venceram (o mapa não cresce para sempre)
setInterval(() => {
  const agora = Date.now()
  for (const [chave, janela] of janelasPorPessoa) if (agora - janela.inicio > janela.janelaMs) janelasPorPessoa.delete(chave)
}, 60_000).unref()

const erroDoSocket = (erro, padrao) => (erro.status >= 400 && erro.status < 500 ? erro.message : padrao)

// grava o último acesso (no máximo 1 vez por minuto por pessoa) e avisa as abas dela
export async function registrarAcessoAgora(usuarioId) {
  const agora = Date.now()
  if (agora - (ultimoRegistroDeAcesso.get(usuarioId) ?? 0) < REGISTRO_DE_ACESSO_MS) return
  ultimoRegistroDeAcesso.set(usuarioId, agora)
  await usuarioModel.registrarAcesso(usuarioId)
  const perfil = await usuarioModel.buscarUltimoAcesso(usuarioId)
  avisarUsuarios([usuarioId], 'ultimo_acesso_atualizado', perfil)
}

async function avisarPresenca(usuarioId, online) {
  const parceiros = await listarParceirosDeConversa(usuarioId)
  if (!parceiros.length) return
  const perfil = await usuarioModel.buscarUltimoAcesso(usuarioId)
  avisarUsuarios(parceiros, 'presenca', { usuario_id: usuarioId, online, ultimo_acesso: perfil?.ultimo_acesso ?? null })
}

export function iniciarSocket(servidor) {
  io = new Server(servidor, {
    path: '/api/socket.io',
    cors: { origin: env.origensDoFront, credentials: true },
    maxHttpBufferSize: 64 * 1024,
    // WebSocket não passa pelo CORS: confere a origem aqui (sem Origin = ferramenta ou teste)
    allowRequest: (req, aceitar) => {
      const origem = req.headers.origin
      aceitar(null, !origem || env.origensDoFront.includes(origem))
    },
  })

  // identifica quem conectou (a mesma sessão do cookie do site); sem login também entra (só ouve o feed público)
  io.use(async (socket, next) => {
    try {
      const sessao = await sessaoDoCookie(socket.handshake.headers.cookie, socket.handshake.headers['user-agent'])
      socket.data.usuarioId = sessao?.usuarioId ?? null
      socket.data.sessaoId = sessao?.sessaoId ?? null
      socket.data.expiraEm = sessao?.expiraEm ?? null
      next()
    } catch (erro) {
      next(new Error('Não foi possível conectar ao tempo real.'))
    }
  })

  io.on('connection', (socket) => {
    const usuarioId = socket.data.usuarioId
    const sessaoId = socket.data.sessaoId
    socket.join('publico')
    if (!usuarioId) return

    // A sessão é conferida a vida toda da conexão, não só ao conectar: sair da conta, encerrar o aparelho
    // ou o bloqueio derrubam a conexão na hora (derrubarConexoes); o login que vence derruba no horário; e,
    // de minuto em minuto, ela confere no banco (pega o bloqueio feito pelo script da equipe, em outro processo).
    socket.join(`sessao:${sessaoId}`)
    const derrubar = () => socket.disconnect(true)
    const msAteVencer = socket.data.expiraEm ? socket.data.expiraEm.getTime() - Date.now() : 0
    const vencimento = setTimeout(derrubar, Math.max(0, Math.min(msAteVencer, 2 ** 31 - 1)))
    let conferidaEm = Date.now()
    const sessaoValida = async () => {
      if (Date.now() - conferidaEm < 15_000) return true
      const valida = await sessaoModel.continuaAberta(sessaoId).catch(() => true) // banco fora: não derruba por isso
      conferidaEm = Date.now()
      if (!valida) derrubar()
      return valida
    }
    const conferencia = setInterval(() => { conferidaEm = 0; sessaoValida() }, 60_000)
    vencimento.unref?.()
    conferencia.unref?.()
    socket.on('disconnect', () => { clearTimeout(vencimento); clearInterval(conferencia) })
    // a sessão pode ter sido encerrada entre a conferência da conexão e a entrada na sala dela (o derrubar não
    // pegaria esta conexão): confere de novo agora
    conferidaEm = 0
    sessaoValida()

    socket.join(`usuario:${usuarioId}`)
    const antes = conexoesPorUsuario.get(usuarioId) ?? 0
    conexoesPorUsuario.set(usuarioId, antes + 1)
    registrarAcessoAgora(usuarioId).catch((erro) => console.error('Erro ao registrar acesso:', erro.message))
    // abriu o site: o que chegou enquanto estava fora passa a "entregue" (dois tiques para quem enviou)
    entregarPendentes(usuarioId).catch((erro) => console.error('Erro ao marcar mensagens como entregues:', erro.message))
    if (antes === 0) avisarPresenca(usuarioId, true).catch(() => {})

    socket.on('disconnect', () => {
      const restantes = (conexoesPorUsuario.get(usuarioId) ?? 1) - 1
      if (restantes > 0) return conexoesPorUsuario.set(usuarioId, restantes)
      conexoesPorUsuario.delete(usuarioId)
      avisarPresenca(usuarioId, false).catch(() => {})
    })

    // mensagens, "digitando" e leituras: por pessoa (somando as abas); o aviso de tela é de cada aba
    const podeMandarMensagem = () => dentroDoLimite('mensagem', usuarioId, 20, 10_000)
    const podeAvisarDigitando = () => dentroDoLimite('digitando', usuarioId, 30, 10_000)
    const podeMarcarLidas = () => dentroDoLimite('lidas', usuarioId, 60, 10_000)
    const podeAvisarTela = criarLimitador(30, 10_000)

    // a aba avisa quando aparece ou some da tela (trocou de aba, minimizou, bloqueou o celular)
    socket.on('na_tela', (naTela) => {
      if (podeAvisarTela()) socket.data.naTela = naTela === true
    })

    socket.on('enviar_mensagem', async (dados, responder) => {
      if (typeof responder !== 'function') return
      if (!podeMandarMensagem()) return responder({ ok: false, erro: 'Muitas mensagens em pouco tempo. Aguarde alguns segundos.' })
      if (!(await sessaoValida())) return responder({ ok: false, erro: 'Sua sessão foi encerrada. Entre de novo.' })
      try {
        const resultado = await salvarMensagem(dados?.conversa_id, usuarioId, dados?.texto)
        await marcarEntregueSeOnline(resultado.mensagem, resultado.participantes)
        avisarUsuarios(resultado.participantes, 'nova_mensagem', resultado.mensagem)
        avisarMensagemNova(resultado.mensagem, resultado.participantes) // notificação no aparelho de quem não está no site
        responder({ ok: true, mensagem: resultado.mensagem })
      } catch (erro) {
        if (!(erro.status < 500)) console.error('Erro ao enviar mensagem pelo socket:', erro)
        if (erro.codigo === 'CONTEUDO_PROIBIDO') anotarRecusa(usuarioId).catch(() => {})
        responder({ ok: false, erro: erroDoSocket(erro, 'Não foi possível enviar a mensagem.') })
      }
    })

    // quem está com a conversa aberta avisa que leu; o outro lado vê os dois tiques
    socket.on('marcar_lidas', async (dados, responder) => {
      const responda = typeof responder === 'function' ? responder : () => {}
      if (!podeMarcarLidas()) return responda({ ok: false, erro: 'Muitos pedidos em pouco tempo.' })
      if (!(await sessaoValida())) return responda({ ok: false, erro: 'Sua sessão foi encerrada. Entre de novo.' })
      try {
        const resultado = await marcarComoLidas(dados?.conversa_id, usuarioId)
        if (resultado.marcadas > 0) {
          avisarUsuarios(resultado.participantes, 'mensagens_lidas', { conversa_id: resultado.conversaId, leitor_id: usuarioId, ate_id: resultado.ateId })
        }
        responda({ ok: true, marcadas: resultado.marcadas })
      } catch (erro) {
        responda({ ok: false, erro: erroDoSocket(erro, 'Não foi possível marcar como lida.') })
      }
    })

    socket.on('digitando', async (dados) => {
      if (!podeAvisarDigitando()) return
      if (!(await sessaoValida())) return
      try {
        const conversaId = lerId(dados?.conversa_id, 'id da conversa')
        const participantes = await participantesDaConversa(conversaId)
        if (!participantes.includes(usuarioId)) return
        avisarUsuarios(participantes.filter((id) => id !== usuarioId), 'digitando', { conversa_id: conversaId, usuario_id: usuarioId })
      } catch {
        // pedido inválido: ignora em silêncio (é só um aviso visual)
      }
    })
  })

  registrar('socket.iniciado', { caminho: '/api/socket.io' })
}

export async function encerrarSocket() {
  if (!io) return
  const atual = io
  io = null
  conexoesPorUsuario.clear()
  janelasPorPessoa.clear()
  await new Promise((resolver) => atual.close(resolver))
}

// manda um evento para as abas/aparelhos dessas pessoas (o REST funciona mesmo sem o socket)
// marca como entregue o que chegou para essa pessoa e avisa cada remetente (os dois tiques cinza)
export async function entregarPendentes(usuarioId, opcoes) {
  const entregues = await marcarComoEntregues(usuarioId, opcoes)
  for (const { conversaId, remetenteId, ateId } of entregues) {
    avisarUsuarios([remetenteId], 'mensagens_entregues', { conversa_id: conversaId, ate_id: ateId })
  }
  return entregues
}

// mensagem nova: se quem recebe está com o site aberto, ela já chega como entregue
export async function marcarEntregueSeOnline(mensagem, participantes) {
  const destinatario = participantes.find((id) => id !== mensagem.remetente_id)
  if (destinatario && estaOnline(destinatario)) {
    await marcarComoEntregues(destinatario, { mensagemId: mensagem.id })
    mensagem.entregue = true
  }
  return mensagem
}

// Derruba as conexões em tempo real dessas sessões ou de todas as sessões dessas contas (saiu, encerrou o
// aparelho, foi bloqueada, excluiu a conta). O site do outro lado volta a conectar como visitante.
export function derrubarConexoes({ sessoes = [], usuarios = [] } = {}) {
  if (!io) return
  const salas = [...sessoes.map((id) => `sessao:${id}`), ...usuarios.map((id) => `usuario:${id}`)]
  if (salas.length) io.in(salas).disconnectSockets(true)
}

export function avisarUsuarios(ids, evento, dados) {
  if (!io || !ids?.length) return
  io.to([...new Set(ids)].map((id) => `usuario:${id}`)).emit(evento, dados)
}

// feed público: todo mundo conectado, com ou sem login
export function publicarParaTodos(evento, dados) {
  if (!io) return
  io.to('publico').emit(evento, dados)
}
