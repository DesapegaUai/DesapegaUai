// npm run bloqueios: a equipe confere as contas bloqueadas por comportamento suspeito.
//
//   npm run bloqueios                          lista as contas bloqueadas agora e as que têm denúncia aberta
//   npm run bloqueios -- --desbloquear 12      a conta 12 volta a entrar (as denúncias abertas dela ficam analisadas)
//   npm run bloqueios -- --bloquear 12 24      bloqueia a conta 12 por 24 horas (até 720), por decisão da equipe
//
// O bloqueio automático vem de services/comportamentoSuspeito.js (moderação e denúncias). Bloqueada, a pessoa não
// entra, todas as sessões caem e, no máximo em 1 minuto, o chat em tempo real dela também.
// No servidor: cd /opt/desapegauai/backend && sudo -u desapegauai npm run bloqueios
import { db } from '../src/config/db.js'
import { REGRAS } from '../src/services/comportamentoSuspeito.js'
import { bloquearConta, desbloquearConta } from '../src/services/sessaoService.js'

function lerAcao([opcao, id, horas]) {
  if (!opcao) return { acao: 'listar' }
  const uso = 'Use: npm run bloqueios  |  npm run bloqueios -- --desbloquear <id>  |  npm run bloqueios -- --bloquear <id> <horas>'
  if (opcao === '--desbloquear' && /^\d+$/.test(id ?? '')) return { acao: 'desbloquear', usuarioId: Number(id) }
  if (opcao === '--bloquear' && /^\d+$/.test(id ?? '') && /^\d+$/.test(horas ?? '') && Number(horas) >= 1 && Number(horas) <= 720) {
    return { acao: 'bloquear', usuarioId: Number(id), horas: Number(horas) }
  }
  throw new Error(uso)
}

const quando = (valor) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(valor))

async function listar() {
  const [bloqueadas] = await db.query(
    'SELECT id, nome, bloqueado_ate, motivo_bloqueio FROM usuario WHERE bloqueado_ate > NOW() ORDER BY bloqueado_ate',
  )
  console.log(bloqueadas.length ? `${bloqueadas.length} conta(s) bloqueada(s) agora:\n` : 'Nenhuma conta bloqueada agora.\n')
  for (const c of bloqueadas) console.log(`#${c.id}  ${c.nome}\n    até ${quando(c.bloqueado_ate)} · ${c.motivo_bloqueio}\n`)

  const [denunciadas] = await db.query(
    `SELECT u.id, u.nome, COUNT(DISTINCT d.denunciante_id) AS pessoas, GROUP_CONCAT(DISTINCT d.motivo) AS motivos
       FROM denuncia d JOIN usuario u ON u.id = d.denunciado_id
      WHERE d.situacao = 'aberta'
      GROUP BY u.id, u.nome ORDER BY pessoas DESC, u.id`,
  )
  if (denunciadas.length) {
    console.log(`Contas com denúncia aberta (com ${REGRAS.denuncias.pessoas} pessoas em ${REGRAS.denuncias.dias} dias, bloqueia sozinho por ${REGRAS.denuncias.horas} h):\n`)
    for (const c of denunciadas) console.log(`#${c.id}  ${c.nome} · ${c.pessoas} pessoa(s) · ${c.motivos}`)
    console.log('')
  }
  console.log('Para decidir: npm run bloqueios -- --desbloquear <id>   ou   npm run bloqueios -- --bloquear <id> <horas>')
}

let codigo = 0
try {
  const { acao, usuarioId, horas } = lerAcao(process.argv.slice(2))
  if (acao === 'listar') await listar()
  if (acao === 'desbloquear') {
    const existia = await desbloquearConta(usuarioId)
    // a equipe revisou: as denúncias abertas dela não bloqueiam de novo
    await db.query("UPDATE denuncia SET situacao = 'analisada' WHERE denunciado_id = ? AND situacao = 'aberta'", [usuarioId])
    console.log(existia ? `Conta #${usuarioId} desbloqueada: já pode entrar de novo.` : `Conta #${usuarioId} não existe.`)
  }
  if (acao === 'bloquear') {
    const [[conta]] = await db.query('SELECT id FROM usuario WHERE id = ?', [usuarioId])
    if (!conta) throw new Error(`Conta #${usuarioId} não existe.`)
    await bloquearConta(usuarioId, { horas, motivo: 'a equipe do DesapegaUai está revisando a conta', origem: 'equipe' })
    console.log(`Conta #${usuarioId} bloqueada por ${horas} hora(s). As sessões dela foram encerradas.`)
  }
} catch (erro) {
  console.error(erro.message)
  codigo = 1
} finally {
  await db.end()
}
process.exit(codigo)
