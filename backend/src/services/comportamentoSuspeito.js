// Bloqueio temporário por comportamento suspeito. Duas regras, com folga para não pegar quem só errou:
// - muitos textos ou fotos recusados pela moderação em pouco tempo (alguém insistindo em anunciar arma,
//   droga ou nudez, ou testando a moderação): 10 em 30 minutos bloqueiam por 1 hora;
// - pessoas diferentes denunciando a conta (pelo chat ou pelo perfil): 3 em 30 dias, de contas com 7 dias ou
//   mais, bloqueiam por 3 dias, até a equipe revisar
//   (a mesma conta do anúncio, que sai da busca com 3 denúncias).
// Bloqueada, a pessoa não entra (vê até quando e por quê), todas as sessões caem e o tempo real é derrubado.
// A equipe confere e desbloqueia com npm run bloqueios. As contas de exemplo do seed ficam de fora das regras
// automáticas: elas não existem para login no site publicado e são usadas o tempo todo pelos testes.
import { db } from '../config/db.js'
import * as usuarioModel from '../models/usuarioModel.js'
import { bloquearConta } from './sessaoService.js'

export const REGRAS = {
  recusas: { quantas: 10, minutos: 30, horas: 1, motivo: 'muitos textos ou fotos foram recusados pela moderação em pouco tempo' },
  // só contam contas com pelo menos 7 dias: 3 contas criadas na hora não bloqueiam ninguém sozinhas (a denúncia
  // delas fica registrada e a equipe vê em npm run bloqueios)
  denuncias: { pessoas: 3, dias: 30, horas: 72, idadeMinimaDias: 7, motivo: 'pessoas diferentes denunciaram a conta, e a equipe vai revisar' },
}

// texto ou foto recusados (422 CONTEUDO_PROIBIDO): anota e bloqueia se passou do limite
export async function anotarRecusa(usuarioId) {
  if (!usuarioId || (await usuarioModel.ehContaDeTeste(usuarioId))) return false
  const { quantas, minutos, horas, motivo } = REGRAS.recusas
  await db.query("INSERT INTO ocorrencia_suspeita (usuario_id, tipo) VALUES (?, 'recusa')", [usuarioId])
  const [[{ total }]] = await db.query(
    "SELECT COUNT(*) AS total FROM ocorrencia_suspeita WHERE usuario_id = ? AND tipo = 'recusa' AND criada_em > NOW() - INTERVAL ? MINUTE",
    [usuarioId, minutos],
  )
  if (Number(total) < quantas) return false
  await bloquearConta(usuarioId, { horas, motivo, origem: 'moderacao' })
  // as recusas que causaram o bloqueio não contam de novo depois que ele acabar
  await db.query("DELETE FROM ocorrencia_suspeita WHERE usuario_id = ? AND tipo = 'recusa'", [usuarioId])
  return true
}

// denúncia nova pelo chat: com 3 pessoas diferentes (denúncias abertas, últimos 30 dias), bloqueia até a revisão
export async function conferirDenuncias(denunciadoId) {
  if (!denunciadoId || (await usuarioModel.ehContaDeTeste(denunciadoId))) return false
  if (await usuarioModel.bloqueioAtivo(denunciadoId)) return false
  const { pessoas, dias, horas, idadeMinimaDias, motivo } = REGRAS.denuncias
  const [[{ total }]] = await db.query(
    `SELECT COUNT(DISTINCT d.denunciante_id) AS total FROM denuncia d JOIN usuario u ON u.id = d.denunciante_id
      WHERE d.denunciado_id = ? AND d.situacao = 'aberta' AND d.criada_em > NOW() - INTERVAL ? DAY
        AND u.criado_em <= NOW() - INTERVAL ? DAY`,
    [denunciadoId, dias, idadeMinimaDias],
  )
  if (Number(total) < pessoas) return false
  await bloquearConta(denunciadoId, { horas, motivo, origem: 'denuncias' })
  return true
}
