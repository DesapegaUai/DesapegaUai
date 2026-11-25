# Criptografia de ponta a ponta no chat (versão experimental)

Situação em 25/11/2026: núcleo e armazenamento no aparelho implementados e testados, só em desenvolvimento (Etapa 1 concluída). Ainda faltam a tela, a integração com o chat, os testes da seção 7 que dependem da tela e a revisão independente. **No site publicado a criptografia fica desligada**, travada no código (`backend/src/config/env.js`), até a revisão independente do protocolo. As telas novas (PIN, ativação, avisos e denúncia com consentimento) esperam a aprovação da prévia; até lá, a tela do chat não usa a criptografia.

## 1. O que fica protegido

| O quê | Protegido de ponta a ponta? | Quem consegue ler |
| --- | --- | --- |
| Texto das mensagens novas, editadas e programadas | Sim | Só os navegadores das duas pessoas |
| Mensagem de texto para quem ainda não ativou a criptografia | Não é enviada: a tela avisa | Ninguém |
| Fotos, vídeos, áudios e legendas | Não | Servidor (moderação, conversão do áudio e da foto) |
| Mensagens de antes da criptografia | Não (aparecem marcadas como sem proteção) | Servidor |
| Quem conversa com quem, sobre qual anúncio, horários, lida, entregue, digitando | Não (metadados) | Servidor |
| Tamanho aproximado do texto | Não | Servidor |
| Mensagem entregue numa denúncia | Não, por escolha de quem denuncia, com consentimento | Equipe do DesapegaUai |
| Notificação no celular | Não mostra o texto, só "Mensagem nova" | Ninguém vê o conteúdo |
| Cópia da chave protegida pelo PIN | Cifrada; o servidor não abre sem o PIN | Só quem sabe o PIN |

## 2. Como ligar em desenvolvimento

No `backend/.env`: `E2EE_CHAT=true`. Com `NODE_ENV=production` ela continua desligada mesmo com essa linha. Para ligar no site publicado, depois da revisão, é preciso tirar o `!producao` do `env.js` de propósito.

Desligada, as rotas `/api/cripto/*` e `/api/conversas/:id/chaves` respondem 404 (menos `/api/cripto/estado`) e o chat funciona como antes.

## 3. Bibliotecas

- **Web Crypto** do navegador: ECDH P-256, HKDF-SHA256, AES-256-GCM e SHA-512.
- **`@noble/hashes` 2.4.0** (versão fixa), só o scrypt, para o PIN: licença MIT, sem dependências, assinatura e procedência conferidas com `npm audit signatures`, auditado pela Cure53 (o Argon2 da mesma biblioteca não foi, por isso não é usado). Não usa `eval` nem WebAssembly, então o CSP do site não precisou mudar.
- **Signal Protocol não foi usado:** a biblioteca oficial é nativa do Node e não tem suporte fora do Signal; as que rodam no navegador estão arquivadas ou paradas.

## 4. Protocolo (versão 1)

Código: `frontend/src/services/cripto/` (`protocolo.js`, `pin.js`, `registroDeMensagens.js`, `regrasDaConversa.js`, `confiancaNasChaves.js`, `armazenamentoLocal.js`). No servidor: `backend/src/services/criptografiaDoChat.js`.

**Chave da conta.** Par ECDH P-256 criado no navegador. A privada é guardada no IndexedDB como não exportável. O servidor guarda a pública (65 bytes em base64url) e calcula a impressão (SHA-256 em hexadecimal). Uma chave ativa por pessoa; a trocada fica guardada, porque as mensagens antigas apontam para ela.

**Chave da conversa.** `ECDH(minha privada, pública do outro)` passa pelo HKDF-SHA256 (sal `DesapegaUai E2EE v1`, info `desapegauai/e2ee/v1/conversa/<conversa>/<impressão de quem envia>/<impressão de quem recebe>`). Uma chave por sentido. Ela nunca passa pelo servidor.

**Mensagem.** Cada mensagem tem uma chave aleatória de 32 bytes, usada uma vez (AES-256-GCM). Ela vai embrulhada com a chave da conversa. Os dois IVs são aleatórios (12 bytes). Dados associados: `desapegauai/e2ee/v1/mensagem|conversa=<id>|remetente=<id>|chaves=<chave de quem envia>,<chave de quem recebe>`.

Formato guardado: `1.<iv da mensagem>.<iv da chave>.<chave embrulhada>.<envelope cifrado>` (base64url, até 5503 caracteres; coluna `cifra` VARCHAR(5600)).

**Envelope (dentro da cifra):**

| Bytes | Conteúdo |
| --- | --- |
| 0 | versão (1) |
| 1 a 16 | id da mensagem: 16 bytes aleatórios, criados por quem envia |
| 17 a 20 | conversa |
| 21 a 24 | quem enviou |
| 25 a 28 | chave de quem enviou |
| 29 a 32 | chave de quem recebe |
| 33 a 34 | número da edição (0 na original) |
| 35 em diante | texto em UTF-8 (1 a 1000 caracteres, sem espaços nas pontas, NFC) |

Quem recebe só aceita se a conversa, quem enviou e as duas chaves de dentro forem iguais às que o servidor diz. O horário não entra no protocolo: nem o do aparelho nem o do servidor provam nada.

### Regras do aparelho

As regras abaixo são funções testadas (`npm run test:cripto`), e o estado delas fica guardado no aparelho (`armazenamentoLocal.js`, testado em navegadores com `npm run test:cripto:navegadores`). Usá-las na tela do chat faz parte da integração, que ainda não foi feita.

**Repetição (`registroDeMensagens.js`).** O aparelho guarda, por conversa, em qual mensagem do servidor cada id apareceu primeiro e a maior edição já aceita.
- Id que já apareceu em outra mensagem do servidor: **recusada** (cópia de cifra antiga).
- Mensagem do servidor que já tinha um id e aparece com outro: **recusada** (conteúdo trocado).
- Edição com número menor que o da última aceita: **recusada** (edição antiga não substitui a nova).
- Num aparelho sem registro (aparelho novo), a lista é avaliada na ordem do servidor e vale a primeira aparição.

**Onde o registro fica (`armazenamentoLocal.js`, implementado).** Banco IndexedDB `desapegauai-cripto`, com quatro partes, todas separadas por conta (duas contas no mesmo navegador não veem o estado uma da outra):
- `chaves`: as minhas chaves (a privada como CryptoKey não exportável), uma por id; a trocada continua guardada para abrir as mensagens antigas;
- `contas`: a chave ativa e o início da criptografia no aparelho;
- `conversas`: os ids aceitos, com a mensagem do servidor e a edição, e a fronteira da conversa;
- `contatos`: a confiança nas chaves de cada contato.

Como ele aguenta o uso real:
- **Várias abas:** ler o registro, aplicar a regra e gravar acontecem numa única transação de escrita do IndexedDB (a mensagem é aberta antes, fora da transação; a regra é síncrona). O navegador não deixa duas transações de escrita no mesmo lugar rodarem juntas, então duas abas não conseguem aceitar o mesmo id em mensagens diferentes. A confiança nas chaves usa o mesmo jeito. Um `BroadcastChannel` só avisa as outras abas para atualizar a tela; a segurança não depende dele.
- **Fechar e abrir o navegador:** o IndexedDB fica no disco. O site pede `navigator.storage.persist()` para o navegador não apagar os dados quando faltar espaço. O Firefox pergunta para a pessoa antes de aceitar, por isso o pedido tem limite de espera e deve ser feito num clique, na tela de ativação.
- **Atualizar o site:** o banco local tem versão; a migração de uma versão para outra só cria, nunca apaga. Uma aba com a versão antiga fecha a conexão sozinha para não travar a atualização.
- **Sem IndexedDB** (algumas janelas anônimas): a criptografia não liga e a tela avisa. Não existe modo "pela metade", porque fechar o navegador apagaria a proteção.
- **A própria chave:** a cada carregamento, o aparelho compara a impressão da chave que o servidor diz ser dele com a guardada: `ok`, `sem_chave_neste_aparelho` (recuperar pelo PIN ou criar outra) ou `diferente` (alerta e não envia).

Se o registro se perder (limpar os dados do site, aparelho novo), o aparelho volta à regra da primeira aparição. Nesse caso, uma cópia antiga cuja original o servidor escondeu ou apagou não é detectada. Esse ponto está na revisão independente, com duas alternativas que não dependem do registro: ligar a cifra ao id da linha no servidor (reservando o id antes de cifrar) ou um número de sequência por remetente dentro do envelope.

**Texto aberto (`regrasDaConversa.js`).** Com a criptografia ligada, todo texto novo vai cifrado e o servidor recusa texto aberto (API, tempo real e programada). No aparelho, texto aberto depois da primeira mensagem cifrada da conversa, ou depois do início da criptografia naquele aparelho, é **recusado**: não aparece como mensagem. A fronteira (o id da primeira cifrada) fica guardada no aparelho, para o servidor não conseguir movê-la escondendo as cifradas antigas. Fotos, vídeos, áudios e legendas aparecem marcados como sem criptografia de ponta a ponta.

**Confiança nas chaves (`confiancaNasChaves.js`).** O servidor entrega as chaves, mas quem decide se confia é o aparelho:
- primeiro contato: a chave é aceita sem conferir e fica guardada;
- conferida: as duas pessoas compararam o código de segurança por um canal confiável (pessoalmente ou numa ligação) e marcaram como igual;
- chave diferente da guardada (troca de aparelho sem PIN, troca de chave ou ataque): o envio trava e as mensagens com a chave nova ficam retidas, até uma decisão explícita: conferir o código da chave nova ou aceitá-la sem conferir. As chaves antigas continuam valendo para as mensagens antigas;
- a cada carregamento, o aparelho confere se a chave que o servidor diz ser dele é a que está no IndexedDB.

**Código de segurança.** 60 dígitos calculados no aparelho com as duas chaves públicas e os dois ids (5200 rodadas de SHA-512, a mesma construção do número de segurança do Signal). O servidor não manda código: se ele entregar uma chave falsa a um dos lados, os códigos das duas telas saem diferentes.

### PIN de recuperação

- Pelo menos 8 caracteres, com letras e números; a tela recomenda 12 ou mais e oferece gerar um PIN aleatório. Recusa sequências óbvias.
- scrypt com N = 2^17, r = 8, p = 1 (128 MiB por tentativa), sal aleatório de 16 bytes, chave de 32 bytes; AES-256-GCM sobre o escalar privado, com o id da conta e a impressão da chave como dados associados.
- Formato: `1.<custo>.<sal>.<iv>.<cifra>`. O custo fica na cópia para poder subir depois.
- Baixar a cópia (`GET /api/cripto/minhas-copias`): só a própria pessoa, 5 por hora e 20 por dia, com registro no log e aviso no sininho a cada download.
- PIN errado não revela nada sobre a chave: toda tentativa roda o scrypt inteiro (o tempo é o mesmo com PIN certo ou errado), e o AES-GCM só devolve "abriu" ou "não abriu", sem pedaço do conteúdo. A tela mostra uma única mensagem ("PIN errado") para qualquer falha.

**Ressalva importante:** o limite de tentativas no servidor **não impede ataque fora do site**. Quem conseguir uma cópia do banco ou de um backup (a cópia de segurança do servidor leva a tabela `chave_cripto`) tenta o PIN no próprio computador, sem limite. Contra esse cenário, o que protege é o scrypt somado ao tamanho do PIN:

| PIN | Notebook i7 com 20 threads (34,6/s, medido) | 1 placa de vídeo topo de linha (12 mil/s, teto calculado) | 100 placas |
| --- | --- | --- | --- |
| 8 caracteres aleatórios, minúsculas e números | 2,6 mil anos | 7,5 anos | 27 dias |
| 12 caracteres aleatórios, minúsculas e números | 4,3 bilhões de anos | 13 milhões de anos | 130 mil anos |
| Escolhido por uma pessoa ("nome + ano") | 33 dias | 2,3 horas | 83 segundos |

Tempo para testar todas as possibilidades (na média, metade). O teto da placa foi calculado pelos parâmetros do scrypt, não medido; a revisão deve medir numa placa de verdade. Por isso também os backups precisam ser protegidos (ver o plano de segurança).

### Denúncia com consentimento

Quem denuncia pode mostrar até 10 mensagens, com `consentimento: true`. Nas cifradas, entrega a chave só daquela mensagem. O servidor abre a cifra guardada no banco, confere o envelope e guarda o texto conferido em `denuncia_mensagem`. A chave não é guardada e não abre nenhuma outra mensagem.

### Moderação

Com a mensagem cifrada, o servidor não modera o texto. As mesmas regras rodam no navegador antes de cifrar, e quem modifica o próprio navegador consegue pular essa conferência. O DesapegaUai não anuncia moderação integral do chat. Fotos, vídeos e legendas continuam com a moderação no servidor.

## 5. Banco e API

Tabelas novas: `chave_cripto` e `denuncia_mensagem`. Colunas novas em `mensagem` e `mensagem_programada`: `cifra`, `chave_remetente_id`, `chave_destinatario_id`. Tipo novo de aviso: `seguranca_chat`. Tudo entra pelo `npm run atualizar`, sem apagar dados. Para voltar ao código antigo depois de existir mensagem cifrada, há um roteiro próprio (fora do repositório, junto com a validação da migração).

Rotas (detalhes em `/api/docs`): `GET /api/cripto/estado`, `GET|POST /api/cripto/minha-chave`, `POST /api/cripto/minha-chave/trocar`, `PUT /api/cripto/minha-chave/copia`, `GET /api/cripto/minhas-copias`, `GET /api/cripto/chaves/:id` e `GET /api/conversas/:id/chaves`. As rotas de mensagem, edição, programada, tempo real e denúncia aceitam os campos da cifra.

O servidor confere: formato da cifra, chave pública na curva P-256, que as chaves da mensagem são das duas pessoas da conversa e estão ativas (a programada aceita chave já trocada), cifra sem texto aberto junto e sem mídia.

## 6. Implementado e validado

| Controle | Implementado | Validado (evidência) |
| --- | --- | --- |
| Primitivas criptográficas certas | Sim | Vetores oficiais (GCM, RFC 5869, RFC 5903, RFC 7914, FIPS 180-2) no Node e em 6 navegadores |
| Privada não exportável | Sim (`protocolo.js`) | `test:cripto` e 6 navegadores: a privada não sai nem em JWK nem em PKCS#8 |
| Privada guardada no aparelho (IndexedDB) | Sim (`armazenamentoLocal.js`) | 6 navegadores: depois de fechar e abrir o navegador, a chave continua não exportável e abre as mensagens; a chave antiga continua abrindo as antigas depois da troca |
| Servidor sem a privada não abre | Sim | `test:cripto` e 6 navegadores |
| Adulteração de qualquer bit e troca de conversa, remetente ou chave | Sim | `test:cripto` (todas as partes da cifra e do envelope) |
| Repetição de cifra e edição antiga | Regras e registro guardado: sim. Tela: **não** | Regras: `test:cripto`. Registro: 6 navegadores, depois de fechar e abrir o navegador a cópia e a edição antiga continuam recusadas; duas abas ao mesmo tempo: 30 rodadas com 40 disputas cada, sempre só uma aceita |
| Texto aberto recusado | Servidor: sim. Aparelho: regras e fronteira guardada: sim. Tela: **não** | API, tempo real e programada (`criptografia-do-chat.test.js`); regras no `test:cripto`; fronteira guardada depois de fechar e abrir o navegador |
| Confiança nas chaves e troca explícita | Regras e confiança guardada: sim. Tela: **não** | Regras: `test:cripto`. 6 navegadores: a chave conferida continua conferida depois de fechar e abrir; uma chave diferente vira pendente, trava o envio e retém as mensagens dela |
| Conferir a própria chave | Sim (função). Tela: **não** | 6 navegadores: `ok`, `diferente` e `sem_chave_neste_aparelho` |
| Atualização do site sem perder o estado | Sim | 6 navegadores: versão nova do banco local, com outra aba aberta na antiga, sem perder registro, fronteira e confiança |
| Contas separadas no mesmo navegador | Sim | 6 navegadores: outra conta não vê o registro nem a confiança da primeira |
| Código de segurança igual nos dois lados | Sim | 30 de 30 pares entre 6 navegadores |
| PIN: regras, scrypt e cópia | Sim | `test:cripto`; cópia feita num navegador aberta em outro (3 de 3) |
| Limite de download da cópia e aviso | Sim | API (aviso no sininho); o limite segue o padrão dos outros limites |
| Denúncia com consentimento | Sim (API) | API: sem consentimento, chave errada e chave de outra mensagem recusadas |
| Comunicação entre navegadores | Sim | Chrome, Edge, Firefox, WebKit, Android e iPhone (emulados): 30 de 30 mensagens |
| Migração do banco | Sim | MySQL 8 e MariaDB 10.4: dados antigos intactos, idempotente, testes da API 376 de 376 num banco limpo |
| Desligada no site publicado | Sim | Teste: com `NODE_ENV=production` e `E2EE_CHAT=true`, continua desligada |
| Revisão independente do protocolo | Não | Pendente: obrigatória antes de ligar em produção |

## 7. Testes obrigatórios antes de ligar o chat

Além da revisão independente:

| Teste | O que precisa comprovar | Situação |
| --- | --- | --- |
| Concorrência | Duas mensagens ao mesmo tempo (duas abas, dois aparelhos) não deixam o registro inconsistente | Registro: testado (duas abas, 1.200 disputas em 6 navegadores). Envio pela tela: pendente |
| Reordenação | Mensagens fora de ordem não quebram a conversa | Regras: avaliação na ordem do servidor testada. Na tela: pendente |
| Edição concorrente | Uma edição antiga não sobrescreve uma nova | Regras e registro guardado: testado. Duas abas editando pela tela: pendente |
| Troca de chave | Chave alterada não é aceita sem decisão explícita | Regras: testado. Na tela: pendente |
| Recuperação | PIN errado não revela nada da chave | Testado: falha sempre com o mesmo erro; cópia de outra conta ou adulterada não abre |
| Sair da conta | Sessões antigas não continuam usando a conta | Testado na auditoria (AUT-12): o token antigo deixa de valer em todos os aparelhos |
| Registro sobrevive | Recarga, reinício do navegador, atualização do site e várias abas | Testado em 6 navegadores (fechar e abrir o navegador com o perfil em disco; versão nova do banco local com outra aba aberta) |
| Atualização do banco | Migração e volta preservam os dados | Testado em MySQL 8 e MariaDB 10.4 (subir, reverter, reaplicar) e no banco de desenvolvimento (seção 8) |
| Compatibilidade | Navegadores e celulares de verdade | Emulados: testado. Aparelhos reais: pendente |

## 8. Registro da migração do banco

- **25/11/2026, desenvolvimento:** aplicada pelo `npm run atualizar` no banco `desapegauai` (computador da Rhayane) e no `desapegauai_conferencia` (testes). O banco de desenvolvimento estava atrás do código: além da criptografia, o atualizar criou as tabelas de 25/11 que faltavam (`historico_preco`, `conversa_fixada`, `mensagem_fixada`, `mensagem_programada`, `denuncia_anuncio`, `lista_compras`) e a coluna `anuncio.status_antes_da_analise`.
- **Cópia de segurança antes de aplicar:** `mysqldump` do banco de desenvolvimento (5,4 MB, SHA-256 `1f69719e…31535c`), guardada fora do repositório. Ela foi **restaurada** num MySQL descartável: 21 tabelas e 65.682 linhas iguais, linha a linha, às do banco depois da migração (a migração não mudou nenhum dado que já existia).
- **Depois de aplicar:** a API respondeu certo com o banco de desenvolvimento (saúde, categorias, busca, lista de conversas com a consulta nova, perfil, avisos e programadas), sem ligar a fila de programadas nem a retenção.
- **Validação da migração:** MySQL 8.0.46 e MariaDB 10.4.32 descartáveis (dados antigos intactos, rodar de novo não muda nada, igual a um banco criado do zero, regras novas e volta testadas) e a bateria da API: 376 de 376 num banco limpo.
- **Site publicado:** não foi alterado.
- O banco de conferência tem dados de rodadas antigas: 7 testes de contagem (perfil, fixar e fotos) falham só nele. Ele não serve como único indicador; a referência é um banco recém-criado.

## 9. Limitações da versão 1

- O código do site vem do próprio servidor: um servidor invadido poderia entregar um JavaScript alterado. Vale para toda criptografia de ponta a ponta feita em site.
- Sem catraca (Double Ratchet): se a privada de uma conta vazar, as mensagens dela podem ser abertas, as antigas e as novas, até a troca da chave.
- A mesma chave fica em todos os aparelhos onde o PIN foi digitado; não há revogação de um aparelho só. Um aparelho que ainda tem a chave abre as mensagens antigas e, logado, também as novas, até a troca. Aparelho perdido: "Sair da conta" (derruba todos os logins) e trocar a chave.
- A omissão de mensagens pelo servidor não é detectada.
- A conferência do código de segurança e o registro de repetição ficam em cada aparelho.
- O VLibras, quando ligado, lê o texto da tela.
- Safari de verdade e celulares simples precisam ser medidos num aparelho.

## 10. Como rodar os testes

```
cd frontend && npm run test:cripto          # protocolo, PIN, repetição, texto aberto e confiança nas chaves
cd frontend && npm run test:cripto:navegadores   # memória do aparelho em Chrome, Edge, Firefox, Safari, Android e iPhone
cd backend && npm test                      # inclui test/criptografia-do-chat.test.js
```
