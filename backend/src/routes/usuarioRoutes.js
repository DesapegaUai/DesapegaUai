import { Router } from 'express'
import * as denuncia from '../controllers/denunciaController.js'
import * as usuario from '../controllers/usuarioController.js'
import { exigirLogin } from '../middlewares/autenticacao.js'
import { limiteGravacao } from '../middlewares/limites.js'

export const usuarioRoutes = Router()

// público: quem não está logado também vê o perfil do vendedor
usuarioRoutes.get('/:id', usuario.verPerfilPublico)
// denunciar o perfil (perfil falso, foto de outra pessoa, golpe, comportamento suspeito), sem precisar de conversa
usuarioRoutes.get('/:id/denuncia', exigirLogin, denuncia.verDePerfil)
usuarioRoutes.post('/:id/denuncia', exigirLogin, limiteGravacao, denuncia.criarDePerfil)
