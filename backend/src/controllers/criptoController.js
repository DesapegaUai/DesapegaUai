// Chaves da criptografia de ponta a ponta do chat (versão experimental, docs/criptografia-do-chat.md).
// O servidor guarda só chaves públicas e a cópia da privada cifrada com o PIN, que ele não consegue abrir.
// Com a criptografia desligada (o padrão, e sempre no site publicado), estas rotas respondem 404,
// menos GET /api/cripto/estado.
import * as chaveCripto from '../models/chaveCriptoModel.js'
import { criptografiaLigada, exigirCriptografiaLigada, lerCopiaDoPin, lerPublica } from '../services/criptografiaDoChat.js'
import { avisarCopiaDeRecuperacaoBaixada } from '../services/notificacaoService.js'
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'
import { lerId } from '../utils/validacao.js'

// GET /api/cripto/estado: a criptografia está ligada neste servidor?
export function estado(req, res) {
  res.json({ ativa: criptografiaLigada() })
}

// GET /api/cripto/minha-chave
export async function minhaChave(req, res) {
  exigirCriptografiaLigada()
  res.json({ chave: chaveCripto.formatar(await chaveCripto.ativaDe(req.usuario.id), { daPropriaPessoa: true }) })
}

// POST /api/cripto/minha-chave { publica, copia_pin? }: a primeira chave da pessoa (409 se já tem)
export async function registrarChave(req, res) {
  exigirCriptografiaLigada()
  const { publica, impressao } = lerPublica(req.body?.publica)
  const copia = lerCopiaDoPin(req.body?.copia_pin)
  const chave = await chaveCripto.registrar(req.usuario.id, { publica, impressao, copia })
  registrar('cripto.chave_criada', { usuario_id: req.usuario.id, chave_id: chave.id, com_pin: Boolean(copia) })
  res.status(201).json({ chave: chaveCripto.formatar(chave, { daPropriaPessoa: true }) })
}

// POST /api/cripto/minha-chave/trocar { publica, copia_pin? }: a chave ativa vira substituída e a nova passa a valer
export async function trocarChave(req, res) {
  exigirCriptografiaLigada()
  const { publica, impressao } = lerPublica(req.body?.publica)
  const copia = lerCopiaDoPin(req.body?.copia_pin)
  const chave = await chaveCripto.trocar(req.usuario.id, { publica, impressao, copia })
  registrar('cripto.chave_trocada', { usuario_id: req.usuario.id, chave_id: chave.id, com_pin: Boolean(copia) })
  res.status(201).json({ chave: chaveCripto.formatar(chave, { daPropriaPessoa: true }) })
}

// PUT /api/cripto/minha-chave/copia { copia_pin }: cria ou troca o PIN da chave ativa
export async function salvarCopia(req, res) {
  exigirCriptografiaLigada()
  const copia = lerCopiaDoPin(req.body?.copia_pin, { obrigatoria: true })
  const chave = await chaveCripto.salvarCopia(req.usuario.id, copia)
  registrar('cripto.pin_salvo', { usuario_id: req.usuario.id, chave_id: chave.id })
  res.json({ chave: chaveCripto.formatar(chave, { daPropriaPessoa: true }) })
}

// GET /api/cripto/minhas-copias: as cópias cifradas com o PIN, para abrir a chave num aparelho novo.
// Com limite de tentativas (5 por hora, 20 por dia), registro no log e aviso no sininho a cada vez.
// O limite não protege quem já tem uma cópia do banco: contra isso valem o scrypt e o tamanho do PIN.
export async function minhasCopias(req, res) {
  exigirCriptografiaLigada()
  const copias = await chaveCripto.copias(req.usuario.id)
  if (!copias.length) throw erroHttp(404, 'Você não tem cópia de recuperação. Sem ela, crie uma chave nova neste aparelho.')
  registrar('cripto.copia_baixada', { usuario_id: req.usuario.id, copias: copias.length })
  await avisarCopiaDeRecuperacaoBaixada(req.usuario.id)
  res.json({ copias })
}

// GET /api/cripto/chaves/:id: uma chave pública pelo id (a própria ou de quem conversa com a pessoa).
// O navegador calcula a impressão sozinho e confere com a que ele já aceitou.
export async function verChave(req, res) {
  exigirCriptografiaLigada()
  const chave = await chaveCripto.buscar(lerId(req.params.id, 'id da chave'))
  if (!chave) throw erroHttp(404, 'Chave não encontrada.')
  const daPropriaPessoa = chave.usuario_id === req.usuario.id
  if (!daPropriaPessoa && !(await chaveCripto.conversamEntreSi(req.usuario.id, chave.usuario_id))) {
    throw erroHttp(403, 'Você só vê a chave de quem conversa com você.')
  }
  res.json({ chave: chaveCripto.formatar(chave, { daPropriaPessoa }) })
}
