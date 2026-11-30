// npm run remover-anuncios -- 13 16 17               mostra o que seria apagado (não apaga nada)
// npm run remover-anuncios -- 13 16 17 --confirmar   apaga esses anúncios
//
// Para a equipe tirar do site anúncios de teste feitos com contas de verdade (a plataforma passou a ser de uso
// real). Cada anúncio sai como no "Excluir" da própria pessoa: com as fotos, as conversas (e as fotos delas), os
// favoritos e a foto de verificação. A pessoa recebe no sininho um aviso honesto ("anúncio de teste retirado"),
// sem dizer que houve denúncia. Para anúncio denunciado, use npm run denuncias -- --remover <id>.
// No servidor: sudo bash /opt/desapegauai/servidor/remover-anuncios.sh 13 16 17 [--confirmar]
import { db } from '../src/config/db.js'
import { env } from '../src/config/env.js'
import * as anuncioModel from '../src/models/anuncioModel.js'
import { idsDasConversasDoAnuncio } from '../src/models/mensagemModel.js'
import * as repo from '../src/repositories/notificacaoRepository.js'
import { apagarDoDisco } from '../src/utils/arquivos.js'
import { pastaDaConversa, pastaDaVerificacao, pastaDoAnuncio } from '../src/utils/fotos.js'
import { registrar } from '../src/utils/log.js'

const argumentos = process.argv.slice(2)
const confirmar = argumentos.includes('--confirmar')
const ids = [...new Set(argumentos.filter((a) => /^\d+$/.test(a)).map(Number))]

try {
  if (!ids.length) throw new Error('Diga os números dos anúncios: npm run remover-anuncios -- 13 16 17 [--confirmar]')
  console.log(`Banco: ${env.db.nome}\n`)
  const [anuncios] = await db.query(
    `SELECT a.id, a.titulo, a.preco, a.status, a.usuario_id, u.nome AS vendedor,
            (SELECT COUNT(*) FROM conversa c WHERE c.anuncio_id = a.id) AS conversas
       FROM anuncio a JOIN usuario u ON u.id = a.usuario_id WHERE a.id IN (?) ORDER BY a.id`,
    [ids],
  )
  const achados = new Set(anuncios.map((a) => a.id))
  for (const id of ids) if (!achados.has(id)) console.log(`#${id}: não existe (nada a fazer)`)
  for (const a of anuncios) {
    console.log(`#${a.id}  ${a.titulo} · R$ ${Number(a.preco).toFixed(2)} · ${a.status} · de ${a.vendedor} · ${a.conversas} conversa(s)`)
  }

  if (!confirmar) {
    console.log('\nNada foi apagado. Para apagar, rode de novo com --confirmar')
  } else {
    for (const a of anuncios) {
      const conversas = await idsDasConversasDoAnuncio(a.id)
      if (!(await anuncioModel.excluir(a.id, a.usuario_id))) continue
      await apagarDoDisco(pastaDoAnuncio(a.id), { tipo: 'pasta_anuncio', anuncio_id: a.id })
      await apagarDoDisco(pastaDaVerificacao(a.id), { tipo: 'pasta_verificacao', anuncio_id: a.id })
      for (const conversaId of conversas) await apagarDoDisco(pastaDaConversa(conversaId), { tipo: 'pasta_conversa', conversa_id: conversaId })
      await repo.criarAviso({
        usuarioId: a.usuario_id,
        tipo: 'anuncio_removido',
        titulo: `Anúncio de teste retirado: ${a.titulo}`.slice(0, 120),
        texto: 'O DesapegaUai passou a ser de uso real, e a equipe retirou os anúncios de teste. Se este anúncio era de verdade, é só publicar de novo.',
      })
      registrar('equipe.anuncio_de_teste_removido', { anuncio_id: a.id, vendedor_id: a.usuario_id })
      console.log(`  apagado: #${a.id} ${a.titulo}`)
    }
    const [[sobra]] = await db.query("SELECT COUNT(*) AS n FROM anuncio WHERE status IN ('ativo', 'reservado')")
    console.log(`\nPronto. Anúncios no ar agora: ${sobra.n}`)
  }
} catch (erro) {
  console.error('Não foi possível remover os anúncios:', erro.message)
  process.exitCode = 1
} finally {
  await db.end()
}
