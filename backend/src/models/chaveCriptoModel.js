// Chaves públicas da criptografia de ponta a ponta do chat (tabela chave_cripto).
// Uma chave ativa por pessoa; a trocada fica guardada (ativa NULL) porque as mensagens antigas apontam para ela.
// A cópia do PIN (copia_pin) só sai para a própria pessoa, pela rota com limite de tentativas.
import { db } from '../config/db.js'
import { erroHttp } from '../utils/erroHttp.js'

const COLUNAS = 'id, usuario_id, publica, impressao, copia_pin IS NOT NULL AS tem_copia, ativa, criada_em, substituida_em'

// para a própria pessoa (com tem_copia) ou para quem conversa com ela (sem)
export function formatar(linha, { daPropriaPessoa = false } = {}) {
  if (!linha) return null
  return {
    id: linha.id,
    usuario_id: linha.usuario_id,
    publica: linha.publica,
    impressao: linha.impressao,
    ativa: Boolean(linha.ativa),
    criada_em: linha.criada_em,
    substituida_em: linha.substituida_em,
    ...(daPropriaPessoa ? { tem_copia: Boolean(linha.tem_copia) } : {}),
  }
}

export async function ativaDe(usuarioId, conexao = db) {
  const [linhas] = await conexao.query(`SELECT ${COLUNAS} FROM chave_cripto WHERE usuario_id = ? AND ativa = TRUE`, [usuarioId])
  return linhas[0] ?? null
}

export async function buscar(id) {
  const [linhas] = await db.query(`SELECT ${COLUNAS} FROM chave_cripto WHERE id = ?`, [id])
  return linhas[0] ?? null
}

function erroDeChaveRepetida(erro) {
  if (erro.code !== 'ER_DUP_ENTRY') return erro
  return /impressao/.test(erro.message)
    ? erroHttp(409, 'Essa chave já está cadastrada.')
    : erroHttp(409, 'Você já tem uma chave ativa. Para criar outra, troque a chave.')
}

// primeira chave da pessoa (409 se ela já tem uma ativa)
export async function registrar(usuarioId, { publica, impressao, copia }) {
  try {
    const [resultado] = await db.query(
      'INSERT INTO chave_cripto (usuario_id, publica, impressao, copia_pin) VALUES (?, ?, ?, ?)',
      [usuarioId, publica, impressao, copia],
    )
    return buscar(resultado.insertId)
  } catch (erro) {
    throw erroDeChaveRepetida(erro)
  }
}

// troca de chave: a ativa vira substituída e a nova passa a valer, na mesma transação
export async function trocar(usuarioId, { publica, impressao, copia }) {
  const conexao = await db.getConnection()
  try {
    await conexao.beginTransaction()
    await conexao.query('UPDATE chave_cripto SET ativa = NULL, substituida_em = NOW() WHERE usuario_id = ? AND ativa = TRUE', [usuarioId])
    const [resultado] = await conexao.query(
      'INSERT INTO chave_cripto (usuario_id, publica, impressao, copia_pin) VALUES (?, ?, ?, ?)',
      [usuarioId, publica, impressao, copia],
    )
    await conexao.commit()
    return buscar(resultado.insertId)
  } catch (erro) {
    await conexao.rollback()
    throw erroDeChaveRepetida(erro)
  } finally {
    conexao.release()
  }
}

// grava (ou troca) a cópia do PIN da chave ativa
export async function salvarCopia(usuarioId, copia) {
  const [resultado] = await db.query('UPDATE chave_cripto SET copia_pin = ? WHERE usuario_id = ? AND ativa = TRUE', [copia, usuarioId])
  if (resultado.affectedRows === 0) throw erroHttp(404, 'Você ainda não tem chave de criptografia.')
  return ativaDe(usuarioId)
}

// as cópias do PIN da pessoa (a ativa e as das chaves trocadas, para ler as mensagens antigas)
export async function copias(usuarioId) {
  const [linhas] = await db.query(
    `SELECT id, publica, impressao, copia_pin, ativa, criada_em FROM chave_cripto
      WHERE usuario_id = ? AND copia_pin IS NOT NULL ORDER BY id DESC`,
    [usuarioId],
  )
  return linhas.map((l) => ({ id: l.id, publica: l.publica, impressao: l.impressao, copia_pin: l.copia_pin, ativa: Boolean(l.ativa), criada_em: l.criada_em }))
}

// as duas pessoas têm (ou tiveram) uma conversa? (para uma ver a chave da outra)
export async function conversamEntreSi(usuarioA, usuarioB) {
  const [linhas] = await db.query(
    `SELECT 1 FROM conversa c JOIN anuncio a ON a.id = c.anuncio_id
      WHERE (c.comprador_id = ? AND a.usuario_id = ?) OR (c.comprador_id = ? AND a.usuario_id = ?) LIMIT 1`,
    [usuarioA, usuarioB, usuarioB, usuarioA],
  )
  return linhas.length > 0
}

// Confere, dentro da transação do envio, se as chaves da cifra são as certas:
// - a do remetente é dele e a do destinatário é da outra pessoa da conversa;
// - exigirAtivas: as duas são as ativas agora (envio e edição). A programada, na hora de sair, aceita
//   chave já trocada, porque foi cifrada quando a programaram.
export async function conferirChavesDaMensagem(conexao, { remetenteId, destinatarioId, chaveRemetenteId, chaveDestinatarioId, exigirAtivas = true }) {
  const [linhas] = await conexao.query('SELECT id, usuario_id, ativa FROM chave_cripto WHERE id IN (?, ?)', [chaveRemetenteId, chaveDestinatarioId])
  const daChave = (id) => linhas.find((l) => l.id === id)
  const remetente = daChave(chaveRemetenteId)
  const destinatario = daChave(chaveDestinatarioId)
  const certas = remetente?.usuario_id === remetenteId && destinatario?.usuario_id === destinatarioId
  if (!certas) throw erroHttp(400, 'As chaves da mensagem cifrada não são das pessoas desta conversa.')
  if (exigirAtivas && (!remetente.ativa || !destinatario.ativa)) {
    throw erroHttp(409, 'A chave de criptografia de uma das pessoas mudou. Atualize a conversa e confira o código de segurança.')
  }
}
