# Módulos de segurança do DesapegaUai

O back-end é organizado em camadas (rotas, controllers, services, models, middlewares e utils). Os módulos de segurança não têm uma pasta própria cada um, mas estão separados por arquivo. Esta tabela diz onde cada responsabilidade está.

Regra que vale em todos os módulos: o id que vem do site (no endereço ou no corpo do pedido) diz **qual** recurso a pessoa quer, nunca **quem** ela é. Quem pede sai sempre da sessão do cookie, conferida no banco (`req.usuario.id`). A propriedade ou a participação é conferida na própria consulta (`WHERE id = ? AND usuario_id = ?`), em anúncios, perfil, favoritos, conversas, sessões e arquivos.

| Módulo | Responsabilidade | Arquivos (em `backend/src`) | Testes |
| --- | --- | --- | --- |
| **auth** | Login com Google (token conferido no servidor), sessões por aparelho, cookie, aviso de novo acesso, confirmação com o Google para o que é importante | `controllers/authController.js`, `services/sessaoService.js`, `models/sessaoModel.js`, `utils/token.js`, `utils/aparelho.js`, `routes/authRoutes.js` | `api.test.js`, `seguranca.test.js`, `protecao-de-contas.test.js` |
| **authorization** | Quem está pedindo e se pode: sessão aberta, dono do anúncio, participante da conversa, confirmação recente | `middlewares/autenticacao.js` (`exigirLogin`), `exigirDono` (anúncios), `exigirParticipante` (conversas), consultas com `usuario_id` nos models, `exigirConfirmacaoRecente` | `seguranca.test.js` (IDOR), `protecao-de-contas.test.js` |
| **security** | Proteções gerais: origem dos pedidos e navegação de outro site, limites de pedidos por conta e por IP, cabeçalhos, CORS e CSP | `middlewares/seguranca.js`, `middlewares/limites.js`, `app.js` (helmet, CORS), `site.js` (CSP do site) | `seguranca.test.js`, `site.test.js` |
| **fraud** | Análise de risco e bloqueio temporário por comportamento suspeito (moderação recusando muito, denúncias de várias pessoas) | `services/comportamentoSuspeito.js`; tabela `ocorrencia_suspeita` | `protecao-de-contas.test.js` |
| **moderation** | Texto e foto proibidos (armas, drogas, conteúdo sexual, ameaça), anúncio em análise com 3 denúncias | `services/moderacaoDeTexto.js`, `services/moderacaoDeImagem.js`, `services/denunciaAnuncioService.js` | `moderacao.test.js`, `moderacao-de-texto.test.js` |
| **reports** | Denúncia de anúncio, de pessoa pelo chat e a revisão da equipe | `controllers/denunciaController.js`, `models/denunciaModel.js`, `controllers/denunciaAnuncioController.js`, `models/denunciaAnuncioModel.js`; scripts `npm run denuncias` e `npm run bloqueios` | `denuncias.test.js`, `preco-sugestao-denuncia.test.js` |
| **audit** | Registro das ações importantes (login, sessões, bloqueios, denúncias, moderação), sem o texto das pessoas | `utils/log.js` (`registrar`) | conferido nos testes de cada ação |
| **uploads** | Arquivos: tipo conferido pelo conteúdo, tamanho, conversão (sem EXIF/GPS), pasta privada do chat, conferência de órfãos | `middlewares/upload.js`, `utils/fotos.js`, `utils/arquivos.js`, `services/conferenciaDeFotos.js` | `exclusao-de-imagens.test.js`, `fotos-do-chat.test.js`, `audios-do-chat.test.js`, `videos-do-chat.test.js` |
| **notifications** | Avisos no sininho e no celular. A notificação de mensagem não leva o texto da mensagem; o aviso de segurança vai sempre | `services/notificacaoService.js`, `services/pushService.js`, `repositories/notificacaoRepository.js` | `aviso-de-mensagem.test.js`, `notificacao-no-celular.test.js` |

Por que não uma pasta por módulo: o back-end é dividido entre três pessoas, e mover todos os arquivos de pasta mudaria todos os imports ao mesmo tempo. Se a equipe quiser, a mudança pode ser feita depois, numa PR só para isso, sem mexer no que cada arquivo faz.
