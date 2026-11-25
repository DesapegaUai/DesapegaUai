import { db } from '../config/db.js'
import { erroHttp } from '../utils/erroHttp.js'

// Quem denuncia precisa participar da conversa; o denunciado é sempre a outra pessoa dela.
// mensagens: as que a pessoa escolheu mostrar para a equipe, já conferidas pelo controller
// ([{ mensagemId, remetenteId, texto, cifrada, enviadaEm }]). Tudo entra na mesma transação.
export async function criar({ conversaId, denuncianteId, motivo, descricao, mensagens = [] }) {
  const conexao = await db.getConnection()
  try {
    await conexao.beginTransaction()
    const [conversas] = await conexao.query(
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

    const [resultado] = await conexao.query(
      `INSERT INTO denuncia (conversa_id, denunciante_id, denunciado_id, motivo, descricao)
       VALUES (?, ?, ?, ?, ?)`,
      [conversaId, denuncianteId, denunciadoId, motivo, descricao],
    )
    for (const m of mensagens) {
      await conexao.query(
        'INSERT INTO denuncia_mensagem (denuncia_id, mensagem_id, remetente_id, texto, cifrada, enviada_em) VALUES (?, ?, ?, ?, ?, ?)',
        [resultado.insertId, m.mensagemId, m.remetenteId, m.texto, m.cifrada, m.enviadaEm],
      )
    }
    await conexao.commit()
    return { ...(await buscarPorId(resultado.insertId)), mensagens_entregues: mensagens.length }
  } catch (erro) {
    await conexao.rollback()
    if (erro.code === 'ER_DUP_ENTRY') throw erroHttp(409, 'Você já denunciou esta conversa. A denúncia está em análise.')
    throw erro
  } finally {
    conexao.release()
  }
}

// As mensagens da conversa que a pessoa quer mostrar na denúncia (com a cifra, para conferir a chave entregue).
export async function mensagensDaConversa(conversaId, ids) {
  if (!ids.length) return []
  const [linhas] = await db.query(
    `SELECT id, conversa_id, remetente_id, texto, foto, video, audio, enviada_em, apagada_em, cifra, chave_remetente_id, chave_destinatario_id
       FROM mensagem WHERE conversa_id = ? AND id IN (?)`,
    [conversaId, ids],
  )
  return linhas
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
