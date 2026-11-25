import { Router } from 'express'
import * as cripto from '../controllers/criptoController.js'
import { exigirLogin } from '../middlewares/autenticacao.js'
import { limiteCopiaPorDia, limiteCopiaPorHora, limiteGravacao } from '../middlewares/limites.js'

export const criptoRoutes = Router()

criptoRoutes.get('/estado', cripto.estado)
criptoRoutes.get('/minha-chave', exigirLogin, cripto.minhaChave)
criptoRoutes.post('/minha-chave', exigirLogin, limiteGravacao, cripto.registrarChave)
criptoRoutes.post('/minha-chave/trocar', exigirLogin, limiteGravacao, cripto.trocarChave)
criptoRoutes.put('/minha-chave/copia', exigirLogin, limiteGravacao, cripto.salvarCopia)
criptoRoutes.get('/minhas-copias', exigirLogin, limiteCopiaPorHora, limiteCopiaPorDia, cripto.minhasCopias)
criptoRoutes.get('/chaves/:id', exigirLogin, cripto.verChave)
