import { Router } from 'express'
import * as auth from '../controllers/authController.js'
import { exigirLogin, identificarUsuario } from '../middlewares/autenticacao.js'
import { limiteGravacao, limiteLogin } from '../middlewares/limites.js'

export const authRoutes = Router()

authRoutes.post('/google', limiteLogin, auth.entrarComGoogle)
authRoutes.get('/sessao', identificarUsuario, auth.sessao)
authRoutes.post('/logout', identificarUsuario, auth.sair)
authRoutes.post('/confirmar', limiteLogin, exigirLogin, auth.confirmar)
authRoutes.get('/sessoes', exigirLogin, auth.listarSessoes)
authRoutes.delete('/sessoes', exigirLogin, limiteGravacao, auth.encerrarOutrasSessoes)
authRoutes.delete('/sessoes/:id', exigirLogin, limiteGravacao, auth.encerrarSessao)
authRoutes.post('/teste', limiteLogin, auth.entrarTeste)
