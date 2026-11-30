import { Router } from 'express'
import * as notificacao from '../controllers/notificacaoController.js'
import { exigirLogin } from '../middlewares/autenticacao.js'
import { limiteGravacao } from '../middlewares/limites.js'

export const notificacaoRoutes = Router()

notificacaoRoutes.get('/push/chave', notificacao.chavePush)
notificacaoRoutes.get('/', exigirLogin, notificacao.listar)
notificacaoRoutes.patch('/lidas', exigirLogin, limiteGravacao, notificacao.marcarLidas)
notificacaoRoutes.get('/preferencias', exigirLogin, notificacao.consultarPreferencias)
notificacaoRoutes.put('/preferencias', exigirLogin, limiteGravacao, notificacao.salvarPreferencias)
notificacaoRoutes.post('/push', exigirLogin, limiteGravacao, notificacao.inscreverAparelho)
notificacaoRoutes.delete('/push', exigirLogin, limiteGravacao, notificacao.removerAparelho)
