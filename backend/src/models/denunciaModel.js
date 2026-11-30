import { db } from '../config/db.js'
import { erroHttp } from '../utils/erroHttp.js'

// Quem denuncia precisa participar da conversa; o denunciado é sempre a outra pessoa dela.
export async function criar({ conversaId, denuncianteId, motivo, descricao }) {
  const [conversas] = await db.query(
    `SELECT c.comprador_id, a.usuario_id AS vendedor_id
       FROM conversa c JOIN anuncio a ON a.id = c.anuncio_id
      WHERE c.id = ?`,
    [conversaId],
  )
  if (conversas.length === 0) throw erroHttp(404, 'Conversa não encontrada.')

  const { comprador_id: compradorId, vendedor_id: vendedorId } = conversas[0]
  if (denuncianteId !== compradorId && denuncianteId !== vendedorId) {
    throw erroHttp(403, 'Você não participa desta conversa.')
  }
  const denunciadoId = denuncianteId === compradorId ? vendedorId : compradorId

  try {
    const [resultado] = await db.query(
      `INSERT INTO denuncia (conversa_id, denunciante_id, denunciado_id, motivo, descricao)
       VALUES (?, ?, ?, ?, ?)`,
      [conversaId, denuncianteId, denunciadoId, motivo, descricao],
    )
    return buscarPorId(resultado.insertId)
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') throw erroHttp(409, 'Você já denunciou esta conversa. A denúncia está em análise.')
    throw erro
  }
}

async function buscarPorId(id) {
  const [linhas] = await db.query(
    'SELECT id, conversa_id, denunciado_id, motivo, descricao, situacao, criada_em FROM denuncia WHERE id = ?',
    [id],
  )
  return linhas[0]
}

// a denúncia que esta pessoa fez nesta conversa, ou null (para a tela saber se já denunciou)
export async function buscarDaConversa(conversaId, denuncianteId) {
  const [linhas] = await db.query(
    `SELECT id, conversa_id, denunciado_id, motivo, descricao, situacao, criada_em
       FROM denuncia
      WHERE conversa_id = ? AND denunciante_id = ?`,
    [conversaId, denuncianteId],
  )
  return linhas[0] ?? null
}

// Denúncia pelo perfil público (29/11): qualquer pessoa logada denuncia um perfil, sem precisar de conversa
// (perfil falso, foto de outra pessoa). Uma denúncia aberta por pessoa para cada perfil.
export async function criarDePerfil({ denunciadoId, denuncianteId, motivo, descricao }) {
  if (denunciadoId === denuncianteId) throw erroHttp(400, 'Você não pode denunciar o seu próprio perfil.')
  const [existe] = await db.query('SELECT 1 FROM usuario WHERE id = ?', [denunciadoId])
  if (!existe.length) throw erroHttp(404, 'Perfil não encontrado.')
  const [jaFez] = await db.query(
    "SELECT id FROM denuncia WHERE conversa_id IS NULL AND denunciante_id = ? AND denunciado_id = ? AND situacao = 'aberta'",
    [denuncianteId, denunciadoId],
  )
  if (jaFez.length) throw erroHttp(409, 'Você já denunciou este perfil. A denúncia está em análise.')
  const [resultado] = await db.query(
    'INSERT INTO denuncia (conversa_id, denunciante_id, denunciado_id, motivo, descricao) VALUES (NULL, ?, ?, ?, ?)',
    [denuncianteId, denunciadoId, motivo, descricao],
  )
  return buscarPorId(resultado.insertId)
}

// a denúncia aberta que esta pessoa fez neste perfil (pelo perfil público), ou null
export async function buscarDoPerfil(denunciadoId, denuncianteId) {
  const [linhas] = await db.query(
    `SELECT id, conversa_id, denunciado_id, motivo, descricao, situacao, criada_em FROM denuncia
      WHERE conversa_id IS NULL AND denunciado_id = ? AND denunciante_id = ? ORDER BY id DESC LIMIT 1`,
    [denunciadoId, denuncianteId],
  )
  return linhas[0] ?? null
}
