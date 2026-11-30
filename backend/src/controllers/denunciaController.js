// Denúncia de usuário feita de dentro do chat. Ela fica na tabela denuncia para a equipe analisar;
// a pessoa denunciada não é avisada e não fica sabendo quem denunciou.
import * as denunciaModel from '../models/denunciaModel.js'
import { participantesDaConversa } from '../models/mensagemModel.js'
import { conferirDenuncias } from '../services/comportamentoSuspeito.js'
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'
import { lerId, lerOpcao, lerTexto } from '../utils/validacao.js'

// as categorias de denúncia de pessoa (pelo chat ou pelo perfil público); 29/11: foto de outra pessoa e suspeito
export const MOTIVOS_DE_DENUNCIA = ['perfil_falso', 'foto_de_outro', 'golpe', 'suspeito', 'ofensa', 'spam', 'proibido', 'falsificado', 'roubado', 'enganoso', 'outro']

// POST /api/conversas/:id/denuncia  { motivo, descricao? }
export async function criar(req, res) {
  const conversaId = lerId(req.params.id, 'id da conversa')
  const motivo = lerOpcao(req.body?.motivo, 'motivo', MOTIVOS_DE_DENUNCIA)
  const descricao = lerTexto(req.body?.descricao, 'descricao', { max: 500 })
  if (motivo === 'outro' && !descricao) {
    throw erroHttp(400, 'Conte o que aconteceu no campo descricao.')
  }

  const denuncia = await denunciaModel.criar({ conversaId, denuncianteId: req.usuario.id, motivo, descricao })
  registrar('denuncia.criada', { denuncia_id: denuncia.id, conversa_id: conversaId, denunciado_id: denuncia.denunciado_id, motivo })
  // 3 pessoas diferentes denunciando: a conta fica bloqueada até a equipe revisar (npm run bloqueios)
  await conferirDenuncias(denuncia.denunciado_id)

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

// POST /api/usuarios/:id/denuncia  { motivo, descricao? }: denunciar um perfil pelo perfil público
// (a pessoa denunciada não é avisada e não fica sabendo quem denunciou; 3 pessoas bloqueiam até a revisão)
export async function criarDePerfil(req, res) {
  const denunciadoId = lerId(req.params.id, 'id do perfil')
  const motivo = lerOpcao(req.body?.motivo, 'motivo', MOTIVOS_DE_DENUNCIA)
  const descricao = lerTexto(req.body?.descricao, 'descricao', { max: 500 })
  if (motivo === 'outro' && !descricao) {
    throw erroHttp(400, 'Conte o que aconteceu no campo descricao.')
  }
  const denuncia = await denunciaModel.criarDePerfil({ denunciadoId, denuncianteId: req.usuario.id, motivo, descricao })
  registrar('denuncia.criada', { denuncia_id: denuncia.id, conversa_id: null, denunciado_id: denunciadoId, motivo, onde: 'perfil' })
  await conferirDenuncias(denunciadoId)
  res.status(201).json({ denuncia })
}

// GET /api/usuarios/:id/denuncia: a denúncia que eu fiz neste perfil (ou null)
export async function verDePerfil(req, res) {
  const denunciadoId = lerId(req.params.id, 'id do perfil')
  res.json({ denuncia: await denunciaModel.buscarDoPerfil(denunciadoId, req.usuario.id) })
}
