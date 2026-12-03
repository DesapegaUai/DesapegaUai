# Back-end (API) do DesapegaUai

Node.js + Express + MySQL.

## Como rodar

1. Copie o `.env.example` para `.env`, preencha o usuário e a senha do seu MySQL e gere o seu `JWT_SEGREDO` (o comando está no próprio `.env.example`).
2. `npm install`
3. `npm run banco`: recria as tabelas e os dados de teste. Em um banco que já tem dados, use `npm run atualizar` para adicionar tabelas novas sem apagar nada.
4. `npm run dev` e abra <http://localhost:3333/api/saude>. Tem que aparecer `{"api":"ok","banco":"ok"}`.

No Windows, se o PowerShell disser que "a execução de scripts foi desabilitada", rode uma vez:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## Como testar

- `npm test`: testes automáticos (467 testes em 42 arquivos, em 03/12/2026). Rode `npm run banco` antes, com o `DB_NAME` de um banco só para os testes.
- Login de teste: `POST /api/auth/teste` com `{ "usuario_id": 1 }` (1 Diego, 2 Larissa, 3 Usuário Teste). Os pedidos seguintes já vão com o cookie do login.
- Pedidos prontos: `test/api.http` (extensão REST Client do VS Code) e a coleção do Postman em `test/DesapegaUai - API (Rhayane)/` (ou o arquivo `.postman_collection.json`, para importar direto no Postman).
- Documentação completa, com todas as rotas e um botão para testar cada uma: <http://localhost:3333/api/docs> (Swagger).

## Rotas

As rotas principais e quem fez cada uma. A lista completa está no Swagger (`/api/docs`).

| Rota | Login | Quem fez |
| --- | --- | --- |
| `GET /api/saude` | não | pronta |
| `POST /api/auth/google` | não | Rhayane |
| `GET /api/auth/sessao` | opcional | Rhayane |
| `POST /api/auth/logout` | não | Rhayane |
| `POST /api/auth/confirmar` (confirmação com o Google) | sim | Rhayane |
| `GET /api/auth/sessoes` (aparelhos conectados) | sim | Rhayane |
| `DELETE /api/auth/sessoes` (encerra os outros) e `/:id` (encerra um) | sim | Rhayane |
| `POST /api/auth/teste` | só em desenvolvimento | Rhayane |
| `GET /api/perfil` | sim | Rhayane |
| `PUT /api/perfil` | sim | Rhayane |
| `PUT /api/perfil/foto` e `DELETE /api/perfil/foto` | sim | Rhayane |
| `DELETE /api/perfil` (excluir a conta e as fotos) | sim | Rhayane |
| `GET /api/categorias` | não | Rhayane |
| `GET /api/cidades` | não | Rhayane |
| `GET /api/cidades/:id/bairros` e `/:id/ruas` | não | Rhayane |
| `GET /api/localizacao/proximos`, `/mapa`, `/distancia`, `/endereco`, `/sugestoes` | opcional | Rhayane |
| `GET /api/localizacao/raios` e `/cep/:cep` | não | Rhayane |
| `POST`, `GET`, `PATCH` e `DELETE /api/localizacao/atual` | sim | Rhayane |
| `GET` e `PUT /api/localizacao/preferencias` | sim | Rhayane |
| `GET`, `POST` e `PATCH /api/localizacao/anuncios/:id` | `GET` opcional; gravar, dono | Rhayane |
| `GET /api/anuncios` (busca) | opcional | Anthony |
| `GET /api/anuncios/:id` | opcional | Marina |
| `POST /api/anuncios` | sim | Marina |
| `PUT /api/anuncios/:id` | dono | Marina |
| `PATCH /api/anuncios/:id/status` | dono | Marina |
| `DELETE /api/anuncios/:id` | dono | Marina |
| `POST /api/anuncios/:id/fotos` | dono | Marina |
| `DELETE /api/anuncios/:id/fotos/:fotoId` | dono | Marina |
| `PATCH /api/anuncios/:id/fotos/:fotoId/capa` | dono | Rhayane |
| `GET` e `POST /api/anuncios/:id/verificacao` (verificação de posse) | dono | Rhayane |
| `GET` e `POST /api/anuncios/:id/denuncia` | sim | Rhayane |
| `GET /api/meus-anuncios` | sim | Marina |
| `GET /api/favoritos` | sim | Marina |
| `POST /api/favoritos/:anuncioId` | sim | Marina |
| `DELETE /api/favoritos/:anuncioId` | sim | Marina |
| `GET /api/usuarios/:id` | não | Rhayane |
| `GET` e `POST /api/usuarios/:id/denuncia` (denúncia de perfil) | sim | Rhayane |
| `GET /api/comparacao` e `/comparacao/busca` | opcional | Rhayane |
| `GET /api/comparacao/sugestao-de-preco` | opcional | Rhayane |
| `GET` e `POST /api/lista-compras`; `PATCH` e `DELETE /api/lista-compras/:id` | sim | Rhayane |
| `GET /api/notificacoes` e `PATCH /api/notificacoes/lidas` | sim | Rhayane |
| `GET` e `PUT /api/notificacoes/preferencias` | sim | Rhayane |
| `GET /api/notificacoes/push/chave` | não | Rhayane |
| `POST` e `DELETE /api/notificacoes/push` (avisos no aparelho) | sim | Rhayane |
| `POST /api/conversas` | sim | Anthony |
| `GET /api/conversas` | sim | Anthony |
| `GET /api/conversas/nao-lidas` | sim | Anthony |
| `DELETE /api/conversas/:id` | participante (some só para quem excluiu) | Rhayane |
| `GET /api/conversas/:id/mensagens` | participante | Anthony |
| `POST /api/conversas/:id/mensagens` | participante | Anthony |
| `PATCH /api/conversas/:id/mensagens/:mensagemId` (editar até 15 min) | quem enviou | Rhayane |
| `DELETE /api/conversas/:id/mensagens/:mensagemId?para=mim` ou `para=todos` (até 2 dias) | participante; para todos, só quem enviou | Rhayane |
| `POST /api/conversas/:id/fotos` | participante | Rhayane |
| `POST /api/conversas/:id/audios` (áudio de até 2 min, convertido para M4A, com as ondas) | participante | Rhayane |
| `GET /api/conversas/:id/audios/:arquivo` | participante | Rhayane |
| `GET /api/conversas/:id/fotos/:arquivo` | participante | Rhayane |
| `POST /api/conversas/:id/videos` e `GET /api/conversas/:id/videos/:arquivo` | participante | Rhayane |
| `GET` e `POST /api/conversas/:id/programadas` (mensagem programada) | participante | Rhayane |
| `POST /api/conversas/:id/programadas/:programadaId/enviar` | quem programou | Rhayane |
| `DELETE /api/conversas/:id/programadas/:programadaId` | quem programou | Rhayane |
| `PUT` e `DELETE /api/conversas/:id/fixar` | participante | Rhayane |
| `GET /api/conversas/:id/mensagens-fixadas` | participante | Rhayane |
| `PUT` e `DELETE /api/conversas/:id/mensagens/:mensagemId/fixar` | participante | Rhayane |
| `GET /api/conversas/:id/denuncia` | participante | Rhayane |
| `POST /api/conversas/:id/denuncia` | participante | Rhayane |
| `GET /api/conversas/:id/comparecimento` | participante | Rhayane |
| `POST /api/conversas/:id/comparecimento` | participante, depois da venda | Rhayane |
| `GET /api/procuras` | opcional | Rhayane |
| `POST /api/procuras` | sim | Rhayane |
| `DELETE /api/procuras/:id` | dono | Rhayane |
| `GET /api/avaliacoes/usuarios/:id` | não | API |
| `GET /api/avaliacoes/minhas` | sim | API |
| `POST /api/avaliacoes/conversas/:id` | comprador após venda | API |

As fotos ficam em `/api/uploads/anuncios/<id do anúncio>/<arquivo>-400.webp` (e `-800`, `-1600`).

As fotos mandadas no chat são privadas: ficam em `backend/uploads-privados/` (fora da pasta pública) e só quem participa da conversa consegue abrir, por `GET /api/conversas/:id/fotos/<foto>-480.webp` (e `-1600`). O envio é `multipart/form-data` com até 5 imagens JPG, PNG ou WebP de até 8 MB no campo `fotos` e, se quiser, a legenda no campo `texto`. Cada foto vira uma mensagem com `foto: { pequena, grande }`.

A denúncia (`POST /api/conversas/:id/denuncia`) recebe `{ motivo, descricao }`, com `motivo` em `perfil_falso`, `foto_de_outro`, `golpe`, `suspeito`, `ofensa`, `spam`, `proibido`, `falsificado`, `roubado`, `enganoso` ou `outro` (em `outro` a `descricao` é obrigatória). Fica na tabela `denuncia` com a situação `aberta`; cada pessoa denuncia uma vez por conversa. A denúncia de perfil (`POST /api/usuarios/:id/denuncia`) usa os mesmos motivos.

## Caminho de uma requisição

```
routes/  -> middlewares/  -> controllers/   -> services/   -> models/
(URL)       (login, limite   (valida, decide   (regras que     (SQL no banco)
             de pedidos)      e responde)       se repetem)
```

## Onde fica cada coisa

| Pasta | O que vai nela |
| --- | --- |
| `src/routes/` | Um arquivo de rotas por módulo, todos já ligados no `routes/index.js`. |
| `src/controllers/` | Um arquivo por módulo, com uma função para cada rota. |
| `src/services/` | Regras de negócio usadas por mais de um lugar: sessões, moderação, análise de risco, avisos, busca, áudio e vídeo do chat, comparador e lista de compras. |
| `src/models/` | As consultas SQL. |
| `src/repositories/` | Consultas SQL de locais, localização e notificações. |
| `src/middlewares/` | Login (`autenticacao.js`), origem dos pedidos (`seguranca.js`), limites (`limites.js`), envio de arquivos (`upload.js`), fotos de anúncio fora do ar (`fotosDoAnuncio.js`) e tratamento de erros (`erros.js`). |
| `src/validations/` | Conferência dos dados de localização. |
| `src/config/` | Leitura do `.env` (`env.js`) e conexão com o MySQL (`db.js`). |
| `src/docs/` | A especificação do Swagger (`openapi.js`). |
| `src/dados/` | Limites dos municípios da Zona da Mata. |
| `src/utils/` | Funções de apoio: `erroHttp`, `validacao`, `token`, `fotos`, `arquivos`, `geo`, `log`, entre outras. |
| `src/socket.js` | Tempo real (Socket.IO): chat, avisos e atualização dos anúncios. |
| `src/site.js` e `src/seo.js` | Em produção, entregam o site, o `robots.txt`, o `sitemap.xml` e a prévia dos links. |
| `database/` | `schema.sql` (tabelas), `seed.sql` (dados iniciais), a base de locais (`dados/`) e os scripts dos comandos abaixo. |
| `test/` | Testes automáticos e os pedidos prontos para o REST Client e o Postman. |

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Roda a API e reinicia sozinha quando um arquivo muda |
| `npm start` | Roda a API sem reiniciar (produção) |
| `npm run banco` | Apaga e recria as tabelas do banco do `.env` com os dados de teste. Só em desenvolvimento |
| `npm run atualizar` | Adiciona tabelas e colunas novas em um banco que já tem dados, sem apagar nada |
| `npm run locais` | Importa as cidades, os bairros e as ruas da Zona da Mata (o `banco` e o `atualizar` já chamam) |
| `npm run denuncias` | Lista os anúncios denunciados. Com `-- --liberar 12` ou `-- --remover 12`, a equipe decide |
| `npm run bloqueios` | Lista as contas bloqueadas. Com `-- --desbloquear 12` ou `-- --bloquear 12 24`, a equipe decide |
| `npm run fotos` | Confere as fotos do disco com o banco e mostra arquivo sem registro e registro sem arquivo. Com `npm run fotos -- --apagar`, corrige |
| `npm run remover-demonstracao` | Mostra as contas de exemplo do seed (Diego, Larissa e Usuário Teste). Com `npm run remover-demonstracao -- --confirmar`, apaga essas contas com os anúncios, as conversas e as fotos delas. Só para o site publicado: os testes usam essas contas |
| `npm run remover-anuncios` | Mostra anúncios de teste feitos com contas de verdade, pelo número. Com `--confirmar`, apaga e avisa quem anunciou |
| `npm test` | Roda os testes automáticos. Use um banco só para os testes |

## Exclusão de fotos

- Excluir uma foto, um anúncio ou a conta apaga o registro do banco e o arquivo do disco. Só o dono consegue.
- O registro sai primeiro e o arquivo depois. Se o disco falhar, o pedido termina bem, a falha vai para o log (`foto.arquivo_nao_apagado`) e o `npm run fotos -- --apagar` apaga o que sobrou.
- Arquivo que já não existe não é erro.
- Nos testes as fotos vão para uma pasta temporária. `PASTA_UPLOADS` e `PASTA_UPLOADS_PRIVADOS` no ambiente trocam o lugar das fotos.

## Combinados

- Toda rota começa com `/api`.
- As respostas são em JSON, e todo erro sai no formato `{ "erro": "mensagem" }`.
- No SQL, os valores vão sempre pelo `?`: `db.query('SELECT * FROM anuncio WHERE id = ?', [id])`. Nunca junte texto que veio do usuário dentro da SQL.
- Senhas e chaves ficam só no `.env`, nunca no código.
