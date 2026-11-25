// Denúncia de usuário feita de dentro do chat. Ela fica na tabela denuncia para a equipe analisar;
// a pessoa denunciada não é avisada e não fica sabendo quem denunciou.
//
// Com a criptografia de ponta a ponta, a equipe não consegue ler a conversa. Quem denuncia pode, com
// consentimento explícito, mostrar até 10 mensagens: nas cifradas, entrega a chave só daquela mensagem; o
// servidor abre, confere o texto e guarda o texto conferido (a chave não fica guardada).
import * as denunciaModel from '../models/denunciaModel.js'
import { participantesDaConversa } from '../models/mensagemModel.js'
import { abrirParaDenuncia } from '../services/criptografiaDoChat.js'
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'
import { lerId, lerOpcao, lerTexto } from '../utils/validacao.js'

export const MOTIVOS_DE_DENUNCIA = ['golpe', 'ofensa', 'spam', 'proibido', 'perfil_falso', 'outro']
export const MAXIMO_DE_MENSAGENS_NA_DENUNCIA = 10

// mensagens: [{ id, chave? }] + consentimento: true. Devolve as mensagens conferidas para gravar.
async function lerMensagensEntregues(conversaId, corpo) {
  const lista = corpo?.mensagens
  if (lista === undefined || lista === null) return []
  if (!Array.isArray(lista) || lista.length === 0 || lista.length > MAXIMO_DE_MENSAGENS_NA_DENUNCIA) {
    throw erroHttp(400, `Escolha de 1 a ${MAXIMO_DE_MENSAGENS_NA_DENUNCIA} mensagens para mostrar (campo mensagens).`)
  }
  if (corpo.consentimento !== true) {
    throw erroHttp(400, 'Para mostrar mensagens para a equipe, confirme que você concorda (campo consentimento: true).')
  }
  const pedidos = lista.map((item) => ({ id: lerId(item?.id, 'id da mensagem'), chave: item?.chave }))
  if (new Set(pedidos.map((p) => p.id)).size !== pedidos.length) throw erroHttp(400, 'A mesma mensagem apareceu duas vezes.')

  const linhas = await denunciaModel.mensagensDaConversa(conversaId, pedidos.map((p) => p.id))
  return pedidos.map(({ id, chave }) => {
    const linha = linhas.find((l) => l.id === id)
    if (!linha) throw erroHttp(404, `A mensagem ${id} não é desta conversa.`)
    if (linha.apagada_em) throw erroHttp(409, `A mensagem ${id} foi apagada.`)
    if (linha.cifra) {
      return { mensagemId: id, remetenteId: linha.remetente_id, texto: abrirParaDenuncia(linha, chave), cifrada: true, enviadaEm: linha.enviada_em }
    }
    if (!linha.texto.trim()) throw erroHttp(400, `A mensagem ${id} não tem texto: fotos, vídeos e áudios a equipe já vê pela conversa.`)
    return { mensagemId: id, remetenteId: linha.remetente_id, texto: linha.texto, cifrada: false, enviadaEm: linha.enviada_em }
  })
}

// POST /api/conversas/:id/denuncia  { motivo, descricao?, mensagens?: [{ id, chave? }], consentimento? }
export async function criar(req, res) {
  const conversaId = lerId(req.params.id, 'id da conversa')
  const motivo = lerOpcao(req.body?.motivo, 'motivo', MOTIVOS_DE_DENUNCIA)
  const descricao = lerTexto(req.body?.descricao, 'descricao', { max: 500 })
  if (motivo === 'outro' && !descricao) {
    throw erroHttp(400, 'Conte o que aconteceu no campo descricao.')
  }
  const participantes = await participantesDaConversa(conversaId)
  if (!participantes.length) throw erroHttp(404, 'Conversa não encontrada.')
  if (!participantes.includes(req.usuario.id)) throw erroHttp(403, 'Você não participa desta conversa.')

  const mensagens = await lerMensagensEntregues(conversaId, req.body)
  const denuncia = await denunciaModel.criar({ conversaId, denuncianteId: req.usuario.id, motivo, descricao, mensagens })
  registrar('denuncia.criada', {
    denuncia_id: denuncia.id, conversa_id: conversaId, denunciado_id: denuncia.denunciado_id, motivo,
    mensagens_entregues: mensagens.length, mensagens_cifradas: mensagens.filter((m) => m.cifrada).length,
  })

  res.status(201).json({ denuncia })
}

// GET /api/conversas/:id/denuncia: a denúncia que eu fiz nesta conversa (ou null)
export async function ver(req, res) {
  const conversaId = lerId(req.params.id, 'id da conversa')
  const participantes = await participantesDaConversa(conversaId)
  if (!participantes.length) throw erroHttp(404, 'Conversa não encontrada.')
  if (!participantes.includes(req.usuario.id)) throw erroHttp(403, 'Você não participa desta conversa.')

  res.json({ denuncia: await denunciaModel.buscarDaConversa(conversaId, req.usuario.id) })
}
