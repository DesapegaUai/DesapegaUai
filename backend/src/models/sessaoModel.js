// Sessões (um login = um aparelho conectado). Toda consulta que mexe numa sessão leva o usuario_id junto:
// ninguém lista nem encerra a sessão de outra pessoa, nem sabendo o id.
import { randomBytes } from 'node:crypto'
import { db } from '../config/db.js'

export const novaChave = () => randomBytes(16).toString('hex') // 32 letras: chave da sessão e id do aparelho

export async function criar({ usuarioId, aparelhoId, aparelho, validadeEmSegundos }) {
  const chave = novaChave()
  const [resultado] = await db.query(
    `INSERT INTO sessao (usuario_id, chave, aparelho_id, aparelho, confirmada_em, expira_em)
     VALUES (?, ?, ?, ?, NOW(), NOW() + INTERVAL ? SECOND)`,
    [usuarioId, chave, aparelhoId, aparelho.slice(0, 60), validadeEmSegundos],
  )
  return { id: resultado.insertId, chave }
}

// A sessão do cookie vale? Aberta, dentro da validade, da mesma conta, com a mesma versão e conta sem bloqueio.
export async function buscarAberta(usuarioId, chave) {
  const [linhas] = await db.query(
    `SELECT s.id, s.aparelho, s.ultimo_uso, s.confirmada_em, s.expira_em, u.versao_sessao,
            (u.bloqueado_ate IS NOT NULL AND u.bloqueado_ate > NOW()) AS bloqueada,
            TIMESTAMPDIFF(SECOND, s.ultimo_uso, NOW()) AS segundos_sem_uso,
            TIMESTAMPDIFF(SECOND, COALESCE(s.confirmada_em, '2000-01-01'), NOW()) AS segundos_desde_confirmacao
       FROM sessao s
       JOIN usuario u ON u.id = s.usuario_id
      WHERE s.chave = ? AND s.usuario_id = ? AND s.encerrada_em IS NULL AND s.expira_em > NOW()`,
    [chave, usuarioId],
  )
  const s = linhas[0]
  if (!s) return null
  return { ...s, versao_sessao: Number(s.versao_sessao), bloqueada: Boolean(s.bloqueada) }
}

// o Socket.IO pergunta de tempo em tempo se a conexão ainda pode continuar
export async function continuaAberta(id) {
  const [linhas] = await db.query(
    `SELECT 1 FROM sessao s JOIN usuario u ON u.id = s.usuario_id
      WHERE s.id = ? AND s.encerrada_em IS NULL AND s.expira_em > NOW()
        AND (u.bloqueado_ate IS NULL OR u.bloqueado_ate <= NOW())`,
    [id],
  )
  return linhas.length > 0
}

export async function marcarUso(id) {
  await db.query('UPDATE sessao SET ultimo_uso = NOW() WHERE id = ?', [id])
}

export async function marcarConfirmada(id) {
  await db.query('UPDATE sessao SET confirmada_em = NOW() WHERE id = ? AND encerrada_em IS NULL', [id])
}

// aparelhos conectados agora (a sessão atual primeiro, depois a de uso mais recente)
export async function listarAbertas(usuarioId, sessaoAtualId) {
  const [linhas] = await db.query(
    `SELECT id, aparelho, criada_em, ultimo_uso FROM sessao
      WHERE usuario_id = ? AND encerrada_em IS NULL AND expira_em > NOW()
      ORDER BY id = ? DESC, ultimo_uso DESC, id DESC`,
    [usuarioId, sessaoAtualId],
  )
  return linhas.map((s) => ({ ...s, atual: s.id === sessaoAtualId }))
}

// Encerra e devolve os ids encerrados (para derrubar o tempo real de cada uma).
// quais: { id } uma, { exceto } todas menos essa, {} todas.
export async function encerrar(usuarioId, { id = null, exceto = null } = {}, motivo) {
  const filtros = ['usuario_id = ?', 'encerrada_em IS NULL']
  const valores = [usuarioId]
  if (id !== null) { filtros.push('id = ?'); valores.push(id) }
  if (exceto !== null) { filtros.push('id <> ?'); valores.push(exceto) }
  const [abertas] = await db.query(`SELECT id FROM sessao WHERE ${filtros.join(' AND ')}`, valores)
  if (!abertas.length) return []
  const ids = abertas.map((s) => s.id)
  await db.query('UPDATE sessao SET encerrada_em = NOW(), motivo_fim = ? WHERE usuario_id = ? AND id IN (?) AND encerrada_em IS NULL', [motivo, usuarioId, ids])
  return ids
}

// Este navegador já entrou nesta conta antes? E a conta já teve algum login? (sem nenhum: é a primeira vez
// da conta, ou o primeiro login depois desta mudança, e não há o que avisar)
export async function historicoDoAparelho(usuarioId, aparelhoId) {
  const [[linha]] = await db.query(
    `SELECT COUNT(*) AS sessoes, COALESCE(SUM(aparelho_id = ?), 0) AS deste_aparelho FROM sessao WHERE usuario_id = ?`,
    [aparelhoId, usuarioId],
  )
  return { contaJaTeveLogin: Number(linha.sessoes) > 0, aparelhoConhecido: Number(linha.deste_aparelho) > 0 }
}

// sessões antigas (vencidas ou encerradas há mais de 90 dias) saem; as recentes ficam para reconhecer o aparelho
export async function limparAntigas(usuarioId) {
  await db.query(
    `DELETE FROM sessao WHERE usuario_id = ?
        AND COALESCE(encerrada_em, expira_em) < NOW() - INTERVAL 90 DAY`,
    [usuarioId],
  )
}
