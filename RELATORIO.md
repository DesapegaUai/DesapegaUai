# Relatório do Projeto DesapegaUai

**Marketplace C2C hiperlocal — Viçosa e região**

| | |
| --- | --- |
| **Instituição** | Centro Universitário de Viçosa – UNIVIÇOSA |
| **Curso** | Análise e Desenvolvimento de Sistemas |
| **Disciplina** | Engenharia de Software I e Projeto Integrador |
| **Grupo** | ByteForce |
| **Professores** | Carlos Henrique Brumatti e Mirella Lopes |
| **Tema** | Cidades Inteligentes |
| **Local e data** | Viçosa – MG, novembro de 2026 |
| **Repositório** | <https://github.com/DesapegaUai/DesapegaUai> |
| **Site no ar** | <https://desapegauai.com.br> |

> Este arquivo foi revisado em 03/12/2026 para acompanhar o que entrou no sistema de 25 a 30/11/2026. A versão em PDF (`docs/relatorio/Relatorio-DesapegaUai-ByteForce.pdf`) é a de 30/11/2026 e não foi alterada.

## Identificação do projeto

- **Nome:** DesapegaUai
- **Grupo:** ByteForce
- **Instituição:** Centro Universitário de Viçosa – UNIVIÇOSA
- **Curso:** Análise e Desenvolvimento de Sistemas
- **Disciplina:** Engenharia de Software I e Projeto Integrador
- **Professores:** Carlos Henrique Brumatti e Mirella Lopes
- **Período de referência:** 2º semestre de 2026

## Integrantes do grupo

| Integrante | Função |
| --- | --- |
| Alice Risso Campos Faria | Desenvolvedora |
| Anthony Araújo Rocha | Desenvolvedor |
| Henrique Lucrécio Brandão | Desenvolvedor |
| João Pedro Fonseca Elias | Desenvolvedor |
| Marina Vieira de Abreu | Desenvolvedora |
| Rayanne Fernandes Fideles | Scrum Master / líder do grupo |
| Rhayane de Freitas Eloi | Product Owner / Dona do Produto |

## 1. Introdução

O presente relatório reúne as informações e atividades documentadas pelo grupo ByteForce no desenvolvimento do projeto DesapegaUai, elaborado no contexto da disciplina Engenharia de Software I e Projeto Integrador, do curso de Análise e Desenvolvimento de Sistemas da UNIVIÇOSA.

O problema que motivou a proposta está relacionado à dificuldade de comprar e vender produtos usados de maneira organizada, centralizada e eficiente. Em canais dispersos, como grupos de mensagens e redes sociais, os anúncios podem se perder, apresentar informações incompletas ou alcançar pessoas de localidades distantes.

O objetivo geral do sistema é facilitar a compra e a venda de produtos usados entre pessoas de uma mesma localidade, aproximando compradores e vendedores por meio de uma plataforma de classificados com foco hiperlocal em Viçosa e região.

Como solução, o DesapegaUai é uma plataforma web de classificados locais — um marketplace C2C hiperlocal — em que as pessoas publicam anúncios, pesquisam produtos por palavra-chave e filtros, veem primeiro o que está mais perto e conversam com o vendedor. A negociação, o pagamento e a entrega são combinados diretamente entre as partes.

## 2. Descrição do projeto

### 2.1 Público-alvo

Pessoas de Viçosa e da Zona da Mata mineira interessadas em comprar ou vender produtos usados, com destaque para os estudantes universitários: os que chegam à cidade e procuram itens por preços acessíveis e os que estão deixando a cidade e desejam vender seus objetos. Duas personas orientaram o projeto:

- **Larissa Andrade (compradora):** 19 anos, no 1º período, recém-chegada a Viçosa, mora em uma república no bairro Ramos e quer montar o quarto gastando cerca de R$ 500, em vez de R$ 2.000 em produtos novos.
- **Diego Martins (vendedor):** 23 anos, no 9º período, vai sair da cidade em 3 semanas e precisa esvaziar o apartamento rápido.

### 2.2 Objetivos

**Objetivo geral:** desenvolver uma plataforma web responsiva de compra e venda de produtos usados entre moradores de Viçosa e região, que estimule o reaproveitamento de bens e a economia circular.

**Objetivos específicos:**

- Organizar a publicação de anúncios.
- Facilitar a localização de produtos por categoria e por localização, priorizando os anúncios próximos ao usuário.
- Permitir que qualquer pessoa pesquise e visualize os detalhes dos anúncios sem precisar de cadastro.
- Permitir o acesso com a conta Google para publicar anúncios, favoritar produtos e conversar com o vendedor.
- Aproximar comprador e vendedor para contato direto.
- Dar segurança à negociação: avaliação do vendedor, selo de vínculo acadêmico, pontos de encontro seguros, denúncia de usuário e de anúncio, moderação do que é publicado e proteção dos dados pessoais.
- Avisar quem procura um produto assim que alguém anunciar algo parecido na mesma cidade (Procura-se).
- Oferecer à região um canal de classificados independente das redes sociais.

### 2.3 Justificativa

Em Viçosa, a compra e venda de usados acontece principalmente em grupos de redes sociais, onde os anúncios se perdem rapidamente e a busca é limitada. Ao mesmo tempo, a cidade recebe e se despede de estudantes a cada semestre: quem chega precisa montar a casa com pouco dinheiro, e quem vai embora precisa se desfazer dos móveis e objetos em pouco tempo.

O DesapegaUai organiza essa troca em um só lugar e, alinhado ao tema Cidades Inteligentes, usa a tecnologia para fortalecer a economia local e reduzir o desperdício:

> alguém desapega → outra pessoa encontra → compra localmente → o produto continua em uso → menos desperdício.

### 2.4 Funcionalidades da versão entregue

| Módulo | Funcionalidades |
| --- | --- |
| Acesso público | Login com Google; busca por palavra-chave e filtros, que perdoa erro de digitação e palavras fora de ordem; 8 categorias; página do anúncio; perfil público do vendedor; páginas de ajuda (como funciona, dicas de segurança, Termos de Uso e Política de Privacidade) |
| Localização | Anúncios por proximidade, a partir do GPS (com permissão) ou da cidade e do bairro escolhidos; distância de 1 a 50 km ou personalizada, e uma barra de 1 a 100 km nos filtros das categorias, que muda os anúncios enquanto a pessoa puxa (sem localização, a distância é medida do centro de Viçosa); nas categorias e na busca, os anúncios de outras cidades aparecem embaixo dos de perto, com a distância; mapa de anúncios |
| Anúncios | Publicar com até 8 fotos; salvar rascunho; editar (com botão Cancelar, que pergunta antes de descartar as mudanças); marcar como reservado ou vendido; excluir; meus anúncios; tag de transporte ("Como levar?": cabe na mochila, em carro de aplicativo ou precisa de carreto); compartilhar o anúncio pelo WhatsApp, Facebook, X ou copiando o link (no celular, pela janela de compartilhar do aparelho) |
| Compras com IA própria | Comparar até 4 anúncios parecidos, com nota de custo-benefício e o motivo; lista de compras particular (até 30 itens), com aviso quando sai um anúncio que combina; sugestão de preço ao anunciar; histórico de preço e aviso de queda de preço para quem favoritou. São regras próprias que rodam no servidor, sem serviço pago e sem mandar dados para fora |
| Procura-se | O comprador publica o que procura, o bairro e até quanto paga; quando alguém anuncia algo compatível na mesma cidade, os dois são avisados |
| Favoritos | Favoritar, visualizar favoritos e remover dos favoritos |
| Negociação / Chat | Conversa em tempo real com o vendedor (confirmação como no WhatsApp: um tique enviada, dois tiques entregue e dois tiques azuis lida, que só ficam azuis quando a outra pessoa abre a conversa; digitando e online); envio de fotos e de vídeos (MP4, MOV do iPhone ou WebM, até 25 MB, assistidos na própria conversa); áudio gravado pelo microfone, ao lado do emoji (até 2 minutos, dá para ouvir antes de mandar; o servidor converte para M4A, que toca em qualquer aparelho, e desenha as ondas do som, como no WhatsApp: onde tem fala as barrinhas sobem e no silêncio fica reto; no balão, a foto de quem mandou, que vira o botão de velocidade, 1x, 1,5x ou 2x, quando o áudio começa a tocar e volta quando ele acaba, como no WhatsApp); balões com visual de iPhone, no verde do site, com o horário no canto e a foto ou o vídeo sem moldura; no celular, as opções da mensagem abrem apertando e segurando, como no WhatsApp; caixa de escrever no estilo do iPhone, com as respostas rápidas atrás de um botão, o "+" para foto, vídeo e câmera e o enviar dentro do campo; sugestão de ponto de encontro seguro; oferta rápida com o valor calculado; editar a própria mensagem (até 15 minutos) e apagar mensagem para mim ou para todos (até 2 dias), como no WhatsApp; arquivar e excluir conversa; fixar até 3 conversas e até 3 mensagens por conversa (24 horas, 7 ou 30 dias); programar mensagem para até 30 dias, que sai sozinha mesmo com o site fechado; reservar ou marcar o anúncio como vendido pela conversa; mandar foto colando um print (Ctrl+V) ou arrastando a imagem para a conversa; painel com todos os emojis, por categorias, com busca em português e os usados por último; barra do anúncio que fica recolhida numa faixa fina e abre ao tocar ou puxar; as caixas de avaliação e de compromisso somem depois de respondidas |
| Avaliação e segurança | Avaliação do vendedor por quem comprou (1 a 5 estrelas, pontos fortes e comentário); reputação no perfil; selo de vínculo acadêmico para quem entra com o e-mail da UFV ou da Univiçosa; compromisso nas entregas (depois da venda, cada lado diz se o outro compareceu); denúncia de usuário pelo chat ou pelo perfil e denúncia de anúncio em 8 categorias; com 3 pessoas denunciando, o anúncio sai da busca até a equipe revisar |
| Moderação e análise de risco | Texto conferido por regras próprias (armas, drogas, conteúdo sexual, ameaça, golpe, produto proibido e links); foto e vídeo conferidos no próprio servidor; declaração de que o produto é seu e pode ser vendido; bloqueio de anúncio duplicado e de excesso de anúncios; verificação de posse com código quando a foto é igual à de outra pessoa ou o preço é muito baixo; bloqueio temporário da conta por comportamento suspeito |
| Notificações | Avisos de anúncios novos, por distância ou só de uma cidade e bairro; aviso de pedido do Procura-se atendido; aviso de mensagem nova com a foto e o nome de quem mandou (sem foto, as iniciais do perfil), no site e no aparelho, mesmo sem ativar nada no sininho; avisos de anúncio com a foto do que foi publicado; contador de mensagens não lidas, também no título da aba |
| Perfil | Visualizar e editar o perfil; foto de perfil com ajuste antes de salvar (arrastar dentro do círculo e aproximar ou afastar), aberto pelo botão ou clicando na própria foto, e a foto que já está no perfil também pode ser ajustada de novo; excluir a conta, com os anúncios, as conversas e as fotos; nome e foto atualizados na hora em todas as telas abertas (perfil, anúncio, avaliações e chat); nas avaliações, o nome e a foto de quem avaliou levam ao perfil dessa pessoa |
| Sessão e segurança da conta | Fazer logout só neste aparelho; lista de aparelhos conectados, com a opção de encerrar um ou todos os outros; aviso de novo acesso; confirmação com o Google para excluir a conta, trocar o telefone e encerrar aparelhos |
| App instalado | O site pode ser instalado na tela de início do celular, com ícone, tela de abertura, barra de baixo e avisos no aparelho |
| Navegação | Os mesmos atalhos, na mesma ordem, em todas as telas: Início, notificações, mensagens (com o número de conversas novas em tempo real), favoritos, conta e Anunciar. No celular e no tablet ficam no alto o Início, o sininho e as mensagens, e o resto desce do menu ☰: o cartão da pessoa, os atalhos Início, Anúncios e Meus anúncios, Favoritos, Procura-se, a cidade, as categorias e o Anunciar. A página Todos os anúncios mostra tudo o que foi publicado, de qualquer distância |
| Acessibilidade | Botões fixos no canto da tela: menu com tamanho do texto, alto contraste, links destacados e pausa das animações; tradução do site para Libras com o VLibras, do Governo Federal, gratuito, no botão com o ícone oficial das mãos do VLibras |

**Fora do escopo desta versão:** cadastro com e-mail e senha, login com Apple, processamento de pagamento, entrega ou frete, pausa de anúncio e painel de administração (a equipe revisa as denúncias e as contas bloqueadas por comando, com `npm run denuncias` e `npm run bloqueios`; ainda não há uma tela para isso). A criptografia de ponta a ponta do chat foi estudada numa branch separada (`feat/criptografia-chat`) e não faz parte da versão entregue.

### 2.5 Principais decisões

- **Login só com Google:** não há cadastro tradicional com senha. A tela de login mantém os campos de e-mail e senha e o botão da Apple do protótipo, mas eles apenas avisam que essas opções ficam para uma próxima versão.
- **Sem pagamento e sem entrega pela plataforma:** comprador e vendedor combinam entre si.
- **Proximidade com privacidade:** a busca usa a localização do usuário só quando ele autoriza; sem isso, ele escolhe a cidade e o bairro. No mapa e nas buscas, o ponto do anúncio é aproximado (fica a até cerca de 200 m do local real), para proteger quem vende.
- **Dados pessoais protegidos (LGPD):** telefone e e-mail não aparecem para outros usuários, e o contato é feito somente pelo chat. As fotos, os vídeos e os áudios trocados no chat só podem ser abertos por quem participa da conversa, e o áudio é guardado sem os dados do arquivo original (aparelho, data, local).
- **Confiança sem burocracia:** o selo de vínculo acadêmico aparece sozinho para quem entra com o e-mail da UFV (@ufv.br) ou da Univiçosa (@univicosa.com.br), que o Google já confirmou. Não é preciso enviar documento, e o e-mail continua sem aparecer para os outros usuários.
- **Avaliação só de negociação real:** só avalia quem conversou com o vendedor, depois que ele marca o anúncio como vendido, e uma única vez por negociação.
- **Nenhum arquivo esquecido no servidor:** foto, vídeo ou áudio apagado sai do disco, e não só da tela. Isso vale para a foto tirada de um anúncio, para o anúncio excluído (com as fotos dele e as das conversas dele), para a troca da foto de perfil, para a conta excluída, para o "apagar para todos" do chat e também para a foto ou o vídeo que as duas pessoas da conversa apagaram "para mim" ou deixaram de ver ao excluir a conversa. Um comando de conferência (`npm run fotos`) acha e apaga o que tiver sobrado por alguma falha.
- **Encontrável no Google e com prévia no WhatsApp:** o site entrega o `robots.txt` e o `sitemap.xml`, e cada página já sai do servidor com o título, a descrição e a foto dela. O anúncio aparece como "Sofá 3 lugares por R$ 780,00 em Centro, Viçosa", com a foto, tanto no Google (com o preço, marcado como produto) quanto no link compartilhado no WhatsApp e no Facebook. As telas da conta e os perfis das pessoas ficam fora do Google, por privacidade.
- **Plataforma web responsiva**, e não aplicativo de loja: funciona no computador, no tablet e no celular, e pode ser instalada na tela de início.
- **Acessibilidade sem custo:** a tradução para Libras usa o VLibras, do Governo Federal, no lugar de ferramentas pagas. O VLibras só é baixado quando alguém clica no botão de Libras, e o tamanho máximo do texto depende da largura da tela, para a página nunca precisar de rolagem para o lado.

### 2.6 Metodologia

O grupo adotou o Scrum, com o trabalho organizado em Sprints. O Trello foi utilizado para distribuir as tarefas e acompanhar as atividades nas colunas Backlog, A Fazer, Fazendo e Feito. A comunicação da equipe aconteceu por WhatsApp e e-mail, e o código foi versionado no GitHub, com uma branch por tarefa e entrada na `main` por pull request.

## 3. Organização e planejamento

A equipe é composta por sete integrantes. Rayanne Fernandes Fideles assumiu a função de Scrum Master e líder do grupo, e Rhayane de Freitas Eloi, a de Product Owner (Dona do Produto). Os demais integrantes atuaram como desenvolvedores.

A organização das tarefas foi apoiada pelo quadro do projeto no Trello, estruturado nas colunas Backlog, A Fazer, Fazendo e Feito. O grupo também registrou o compromisso de participação por meio de um termo de aceite.

Quadro do projeto no Trello: <https://trello.com/b/duOSoj3f/ads-300-2026-02-desapegauai>

O planejamento das Sprints acompanhou a evolução do projeto: definição inicial e estruturação; compreensão dos usuários e representação inicial da solução; levantamento de requisitos e modelagem; documentação dos fluxos e estados; e, por fim, a Sprint 5, de implementação, testes e entrega.

O Product Backlog foi representado pelas funcionalidades previstas para o MVP: autenticação, publicação e manutenção de anúncios, consulta e filtragem de produtos e contato entre comprador e vendedor. O documento de requisitos também contempla critérios de aceitação, regras de negócio, exceções e requisitos não funcionais de segurança, privacidade, usabilidade e responsividade.

| Sprint | Período | Entregas |
| --- | --- | --- |
| 1 – Planejamento e estruturação | 13/08/2026 a 20/08/2026 | Formação do grupo, termo de aceite, definição do problema e da proposta, criação do quadro no Trello |
| 2 – Desenvolvimento inicial | 13/08/2026 a 13/09/2026 | Personas, mapa de empatia, protótipos de baixa fidelidade, Termos de Uso e Política de Privacidade |
| 3 – Requisitos e casos de uso | 16/08/2026 a 01/11/2026 | Diagrama de casos de uso, documento de requisitos do MVP e casos de uso expandidos |
| 4 – Fluxos e estados | 16/08/2026 a 01/11/2026 | Diagramas de atividades e diagrama de estados |
| 5 – Implementação, testes e entrega | 04/11/2026 a 21/11/2026 | Sistema implementado (front-end, API e banco de dados), testes e documentação final |

## 4. Desenvolvimento das Sprints

### 4.1 Sprint 1 – Planejamento e estruturação

Na primeira Sprint, o grupo formalizou sua composição e registrou o compromisso de participação por meio do termo de aceite. Também identificou o problema que motivou a proposta: a dificuldade de comprar e vender produtos usados de maneira organizada, centralizada e eficiente.

A equipe definiu como direção inicial a criação de uma plataforma simples e intuitiva, capaz de facilitar a publicação de anúncios, a localização de produtos e a conexão entre compradores e vendedores. Nessa etapa, também foi criado o quadro no Trello para apoiar a distribuição e o acompanhamento das tarefas.

Como resultado, a Sprint 1 estabeleceu a base organizacional do grupo, registrou o problema a ser tratado e definiu a proposta inicial da solução.

### 4.2 Sprint 2 – Desenvolvimento inicial

A segunda Sprint concentrou-se na compreensão das necessidades dos usuários e na representação inicial da plataforma. Foram consideradas as perspectivas de compradores que buscam produtos acessíveis na cidade e de vendedores que desejam anunciar itens de forma rápida.

O mapa de empatia (Figura 1) organiza o que o público pensa e sente, ouve, vê, fala e faz, além de registrar dores e necessidades. Entre os pontos destacados estão a busca por preços mais baixos, o receio de golpes, a dificuldade de encontrar anúncios próximos e a necessidade de contato e negociação mais simples.

![Mapa de empatia do DesapegaUai](docs/relatorio/figuras/figura-01-mapa-de-empatia.png)

_Figura 1 – Mapa de empatia do DesapegaUai (Sprint 2)._

Também foram produzidos protótipos de baixa fidelidade para representar visualmente a proposta das telas. O primeiro (Figura 2) apresenta a tela de login, com campos de e-mail e senha, opção de recuperação de senha, aceite dos termos e alternativas de acesso por Google e Apple. O segundo (Figura 3) representa um esboço da organização da tela principal e de seus componentes.

![Protótipo de baixa fidelidade da tela de login](docs/relatorio/figuras/figura-02-prototipo-login.png)

_Figura 2 – Protótipo de baixa fidelidade: tela de login (Sprint 2)._

![Protótipo de baixa fidelidade da tela principal](docs/relatorio/figuras/figura-03-prototipo-tela-principal.png)

_Figura 3 – Protótipo de baixa fidelidade: tela principal (Sprint 2)._

Nesta Sprint também foram elaborados os Termos de Uso e a Política de Privacidade do projeto. O gráfico de Burndown (Figura 4) acompanha o trabalho restante ao longo da Sprint.

![Gráfico de Burndown da Sprint 2](docs/relatorio/figuras/figura-04-burndown-sprint-2.png)

_Figura 4 – Gráfico de Burndown da Sprint 2._

### 4.3 Sprint 3 – Requisitos e casos de uso

A terceira Sprint avançou da compreensão dos usuários para a especificação do sistema. Foi produzido o documento de requisitos do MVP, organizado em requisitos funcionais e não funcionais. Entre as funcionalidades especificadas estão cadastro, login, logout, publicação, visualização, edição e exclusão de anúncios, alteração de status, gerenciamento dos próprios anúncios, página inicial, pesquisa, filtros e contato com o vendedor.

Os requisitos não funcionais abordam segurança, privacidade e conformidade com a LGPD, usabilidade e responsividade em computadores, tablets e smartphones. O documento também descreve critérios de aceitação, pré-condições, dados de entrada, regras de negócio, exceções e pós-condições.

O diagrama de casos de uso (Figura 5) representa graficamente as funcionalidades e as interações dos atores com o sistema. Ele complementa os casos de uso expandidos e a documentação de requisitos elaborada nesta etapa.

![Diagrama UML de casos de uso](docs/relatorio/figuras/figura-05-casos-de-uso.png)

_Figura 5 – Diagrama UML de casos de uso (Sprint 3)._

O gráfico de Burndown da Sprint 3 (Figura 6) acompanha o trabalho restante até o prazo final.

![Gráfico de Burndown da Sprint 3](docs/relatorio/figuras/figura-06-burndown-sprint-3.png)

_Figura 6 – Gráfico de Burndown da Sprint 3._

**Definições consolidadas na implementação.** Os materiais de requisitos e os fluxos de casos de uso traziam diferenças em dois pontos, que foram fechados na Sprint 5: o método de autenticação ficou definido como login somente com a conta Google, e o limite de imagens ficou em até 8 fotos por anúncio.

### 4.4 Sprint 4 – Fluxos e estados

Na quarta Sprint, o grupo documentou os fluxos de atividades, os estados do sistema e o acompanhamento do trabalho por meio do Burndown. O diagrama de atividades representa a sequência de ações e decisões em quatro processos: fazer login com Google, publicar anúncio, pesquisar anúncios e entrar em contato com o vendedor.

O primeiro fluxo (Figura 7) representa o acesso público por autenticação Google, incluindo os caminhos de sucesso, de cancelamento ou falha e a identificação do primeiro acesso.

![Diagrama de atividades do login com Google](docs/relatorio/figuras/figura-07-atividades-login-google.png)

_Figura 7 – Diagrama de atividades: login com Google (Sprint 4)._

O segundo fluxo (Figura 8) detalha a publicação de um anúncio, incluindo a autenticação quando necessária, o preenchimento dos dados do produto, a validação e o retorno de erro ou sucesso.

![Diagrama de atividades da publicação de anúncio](docs/relatorio/figuras/figura-08-atividades-publicar-anuncio.png)

_Figura 8 – Diagrama de atividades: publicar anúncio (Sprint 4)._

O terceiro fluxo (Figura 9) apresenta a pesquisa por palavra-chave e filtros, com tratamento para a situação em que nenhum anúncio correspondente é encontrado.

![Diagrama de atividades da pesquisa de anúncios](docs/relatorio/figuras/figura-09-atividades-pesquisar-anuncios.png)

_Figura 9 – Diagrama de atividades: pesquisar anúncios (Sprint 4)._

O quarto fluxo (Figura 10) descreve o contato com o vendedor, desde a visualização do anúncio até o envio da mensagem e a confirmação ou nova tentativa em caso de erro.

![Diagrama de atividades do contato com o vendedor](docs/relatorio/figuras/figura-10-atividades-contato-vendedor.png)

_Figura 10 – Diagrama de atividades: entrar em contato com o vendedor (Sprint 4)._

O diagrama de estados (Figura 11) representa os estados principais da plataforma, incluindo tela de boas-vindas, usuário autenticado ou não autenticado, navegação e pesquisa, visualização de anúncio, negociação, acordo fechado, publicação, anúncio ativo, pausado, excluído ou concluído, perfil do usuário e sessão encerrada. As transições indicam as ações que levam de um estado a outro.

![Diagrama de estados da plataforma](docs/relatorio/figuras/figura-11-diagrama-de-estados.png)

_Figura 11 – Diagrama de estados da plataforma DesapegaUai (Sprint 4)._

O gráfico de Burndown da Sprint 4 (Figura 12) registra as duas entregas da Sprint, o diagrama de atividades e o diagrama de estados.

![Gráfico de Burndown da Sprint 4](docs/relatorio/figuras/figura-12-burndown-sprint-4.png)

_Figura 12 – Gráfico de Burndown da Sprint 4._

### 4.5 Sprint 5 – Implementação, testes e entrega

Na Sprint 5, o grupo implementou o sistema, integrou o front-end à API e ao banco de dados, testou e preparou a entrega. O código está no repositório do projeto no GitHub, e o histórico registra as entregas:

| Data | Entrega |
| --- | --- |
| 04/11/2026 | Estrutura inicial do projeto |
| 07 e 08/11/2026 | Base da API e banco de dados; login com Google, perfil, categorias e cidades; anúncios e favoritos |
| 09/11/2026 | Busca de anúncios |
| 16 a 19/11/2026 | Telas de login, Home, categorias, favoritos, conversas e perfil; ligação entre as telas e avaliação do vendedor |
| 20/11/2026 | Conversas, mensagens e chat em tempo real |
| 21/11/2026 | Versão final: localização e mapa, notificações, fotos e denúncia no chat, perfil público do vendedor, Procura-se, tag de transporte, status reservado, selo de vínculo acadêmico, compromisso nas entregas, ajustes de visual, testes e relatório |
| 22/11/2026 | Publicação do sistema na internet, na AWS; ajustes de visual encontrados no site publicado; botões de acessibilidade e tradução para Libras (VLibras); editar e apagar mensagem e confirmação de leitura no chat; anúncios de outras cidades nas categorias e na busca; login indo direto para a tela inicial; site publicado só com anúncios reais, no domínio desapegauai.com.br; aviso de mensagem nova com a foto de quem mandou, mesmo sem ativar os avisos; foto no chat colando um print ou arrastando a imagem; conversa ocupando a tela toda, com a barra do anúncio recolhida; compartilhar anúncio; perfil atualizado em tempo real; painel completo de emojis; vídeo no chat |
| 23/11/2026 | Hospedagem trocada da AWS para a Azure, com o banco começando do zero; conferência de segurança do site publicado; API atendendo só por dentro do servidor; cópia de segurança automática do banco e das fotos; foto da cidade na página inicial sem o alto do morro; menu do celular e do tablet (sininho e mensagens à vista, o resto no menu que desce); a mesma ordem dos ícones em todas as telas; página Todos os anúncios; rodapé sem a linha da cidade e sem o Instagram |
| 24/11/2026 | Áudio no chat (gravar, ouvir antes de mandar, ondas do som e velocidade); foto do anúncio na tela de edição; avisos que não se repetem ao recarregar; preço digitado com ponto ("99.90"); Editar perfil com internet lenta; limpeza de arquivos antigos do repositório; varredura de dados sensíveis no site e nas respostas da API (nenhum vazamento encontrado); botão Cancelar na edição do anúncio; site indexado no Google (Search Console); foto de quem mandou no balão do áudio |
| 25/11/2026 | Comparador e lista de compras com IA própria, mensagem programada, chat em cartões, fixar conversa e mensagem, queda e sugestão de preço, denúncia de anúncio, moderação de texto, foto e vídeo e correções de segurança; marcador do mapa flutuando |
| 26 e 27/11/2026 | Site instalado como app no celular: tela de abertura, ícones, barras e login ao abrir; câmera do chat; notificação no padrão profissional |
| 28/11/2026 | Visual novo nas telas do site (mensagens, perfil, menu, barra de baixo, cidade, categorias, página do anúncio e logo); dados do anúncio para o Google; entrega com mais de uma opção |
| 29/11/2026 | Busca que perdoa erro de digitação; página que não existe responde 404; segurança de contas e anúncios (sessões por aparelho, confirmação com o Google, bloqueio por comportamento suspeito, verificação de posse, denúncia de perfil e 8 categorias de denúncia); comando para a equipe remover anúncios de teste |
| 30/11/2026 | Verde da logo no lugar do verde-limão, preço em texto, listagens mais enxutas, caixas no visual novo, correções do servidor e abertura do app com o letreiro |

**Arquitetura.** O sistema tem três partes: o front-end (site em React), a API (Node.js com Express) e o banco de dados MySQL. O site conversa com a API por pedidos HTTP e por uma conexão em tempo real (Socket.IO), usada no chat, nos avisos e na atualização dos anúncios. A API está documentada em `/api/docs`.

**Banco de dados.** O modelo está em `backend/database/schema.sql`, com 30 tabelas: cidade, bairro, rua, usuario, sessao, categoria, subcategoria, anuncio, foto_anuncio, historico_preco, localizacao_anuncio, localizacao_usuario, preferencia_localizacao, favorito, lista_compras, conversa, conversa_fixada, mensagem, mensagem_oculta, mensagem_fixada, mensagem_programada, avaliacao, comparecimento, procura, denuncia, denuncia_anuncio, ocorrencia_suspeita, analise_risco, notificacao e inscricao_push. A base de locais reúne 142 cidades da Zona da Mata mineira, com seus bairros, localidades e ruas, a partir de dados públicos do IBGE e do OpenStreetMap.

**Publicação.** O sistema está no ar em <https://desapegauai.com.br>, domínio próprio registrado no Registro.br. Ele roda em uma máquina virtual Linux da Azure, na conta gratuita, com Ubuntu 24.04. O site, a API e o banco MySQL ficam no mesmo servidor. Em produção a própria API entrega o site, então tudo fica no mesmo endereço e o login e o chat em tempo real funcionam. O Caddy recebe os acessos em HTTPS, com certificado gratuito do Let's Encrypt que se renova sozinho, e o endereço com www leva para o domínio oficial. No Google Cloud, o endereço publicado foi cadastrado e o login foi liberado para qualquer conta Google. O servidor faz sozinho uma cópia de segurança do banco e das fotos todo dia, e ela pode ser baixada para outro computador e restaurada num servidor novo.

Foi escolhida uma máquina virtual porque o chat precisa do servidor sempre ligado, as fotos ficam em disco e a busca por distância usa o MySQL 8. Hospedagens que desligam quando ninguém está usando não servem para o projeto.

O servidor baixa o código direto da `main` do GitHub. Para atualizar o site, basta juntar a mudança na `main` e rodar o script `servidor/atualizar.sh` no servidor: o banco, as fotos e as senhas ficam como estão. O passo a passo da publicação está em `docs/publicacao.md`.

**Diferença em relação à modelagem.** O diagrama de estados prevê a pausa de anúncio. Na versão entregue, o anúncio pode ser um rascunho, estar ativo, ser marcado como reservado (continua na busca, com a etiqueta) ou como vendido (sai da busca). Também pode ficar em análise, depois de denúncias, ou esperando a verificação de posse, e nos dois casos sai da busca. A pausa ficou para uma próxima versão.

**Telas do sistema.** As capturas abaixo foram feitas na versão de 21/11/2026, antes do visual novo de 28 a 30/11, com os usuários de exemplo do banco de testes (os anúncios de exemplo não têm foto cadastrada).

![Tela inicial](docs/relatorio/telas/tela-01-home.jpg)

_Figura 13 – Tela inicial (Home)._

![Busca por proximidade](docs/relatorio/telas/tela-02-busca-por-proximidade.jpg)

_Figura 14 – Busca de anúncios por proximidade, com a escolha da distância._

![Mapa de anúncios](docs/relatorio/telas/tela-03-mapa-de-anuncios.jpg)

_Figura 15 – Mapa de anúncios, com os pontos aproximados._

![Página do anúncio](docs/relatorio/telas/tela-04-anuncio.jpg)

_Figura 16 – Página do anúncio._

![Perfil público do vendedor](docs/relatorio/telas/tela-05-perfil-do-vendedor.jpg)

_Figura 17 – Perfil público do vendedor, com reputação, anúncios e avaliações._

![Chat com o vendedor](docs/relatorio/telas/tela-06-chat.jpg)

_Figura 18 – Chat em tempo real com o vendedor._

![Favoritos](docs/relatorio/telas/tela-07-favoritos.jpg)

_Figura 19 – Favoritos._

![Meu perfil](docs/relatorio/telas/tela-08-meu-perfil.jpg)

_Figura 20 – Perfil do usuário._

![Preferências de notificações](docs/relatorio/telas/tela-09-preferencias-de-notificacoes.jpg)

_Figura 21 – Preferências de notificações, com a escolha da localidade dos avisos._

![Publicar anúncio](docs/relatorio/telas/tela-10-publicar-anuncio.jpg)

_Figura 22 – Publicação de anúncio._

| Home | Busca | Chat |
| --- | --- | --- |
| ![Home no celular](docs/relatorio/telas/tela-11-celular-home.jpg) | ![Busca no celular](docs/relatorio/telas/tela-12-celular-busca.jpg) | ![Chat no celular](docs/relatorio/telas/tela-13-celular-chat.jpg) |

_Figura 23 – O sistema no celular: Home, busca e chat._

## 5. Testes

Os testes automáticos da API e do navegador (Chrome) foram rodados de novo em 03/12/2026, na versão de 30/11. Os outros resultados são das rodadas de 21 a 24/11/2026.

| O que foi testado | Como | Resultado |
| --- | --- | --- |
| Funcionalidades da API (login, perfil, anúncios, favoritos, busca, localização, conversas, chat em tempo real, fotos do chat, avaliações, denúncias, notificações, Procura-se, tag de transporte, status reservado, selo de vínculo acadêmico, compromisso nas entregas, segurança, exclusão de imagens e de conta, entrega do site em produção e editar, apagar e confirmação de leitura das mensagens e notificação de mensagem nova no aparelho, foto atual de quem avaliou, perfil atualizado em tempo real, vídeo no chat, áudio no chat (conversão para M4A, duração, ondas do som, quem pode ouvir, recusas e apagar) e apagar do disco a foto, o vídeo ou o áudio que ninguém vê mais, e Google: robots.txt (com a API das páginas públicas aberta para o Google montar o anúncio), nome do site e logo para o Google, sitemap.xml, título, descrição e foto de cada página, e a documentação da API completa no Swagger; e, desde 25/11, comparador e lista de compras, mensagem programada, fixar, sugestão e queda de preço, moderação, busca com erro de digitação, sessões por aparelho, análise de risco e verificação de posse) | 467 testes automáticos, em 42 arquivos (`npm test` na pasta `backend`) | 467 de 467 aprovados |
| Fluxos no navegador (buscar por proximidade, trocar a distância, usar sem GPS, publicar anúncio, chat entre duas contas, avisos, perda de conexão, Procura-se, anúncio reservado, botões de acessibilidade, editar e apagar mensagem, confirmação de leitura (azul só quando a outra pessoa abre a conversa), login indo para a tela inicial, anúncios de outras cidades nas categorias, aviso de mensagem nova com a foto de quem mandou, foto mandada colando um print ou arrastando a imagem, compartilhar anúncio, painel de emojis, vídeo no chat, barra de distância nos filtros, apertar e segurar a mensagem no celular, caixa de escrever, conversa sem barra de rolagem para o lado em 8 larguras de tela, perfil de quem avaliou a partir da avaliação e ajuste da foto de perfil nas telas Meu perfil e Editar perfil, menu do celular e número de mensagens novas no ícone, editar anúncio com foto e cancelar a edição (pergunta antes de descartar), e áudio no chat: gravar, ouvir antes de mandar, a outra pessoa receber com as ondas e ouvir, a foto que vira a velocidade ao tocar e volta quando o áudio acaba, apagar, microfone bloqueado e navegador sem gravador; e, desde 25/11, app instalado, barra de baixo, assistente de compras, mensagem programada, fixar, moderação, notificação no celular, páginas Mensagens e Meu perfil, denúncia de perfil e verificação de posse) | 101 testes automáticos com Playwright, no Chrome (`npm run e2e` na pasta `frontend`) | 101 de 101 aprovados |
| Outros navegadores (rodada de 24/11) | Os 50 testes que existiam em 24/11, no Edge, no Firefox, no WebKit (motor do Safari), em tela de tablet e em tela de celular (Android e iPhone) | 50 de 50 no Edge, no tablet e no celular Android. No Firefox, 48 de 50: ficam de fora o colar print e arrastar imagem (o Firefox não deixa um teste simular colar ou arrastar arquivo) e a gravação de áudio (só o Chrome e o Edge de teste têm microfone de mentira). No WebKit e no iPhone, 47 de 50: ficam de fora os três testes de áudio, porque o WebKit de teste do Windows não tem gravador nem toca áudio; o Safari de verdade tem os dois, então o áudio deve ser conferido num iPhone depois de publicar. Dois testes de tempo real (chat e feed) falharam uma vez no WebKit de teste, por oscilação da conexão dele, e passaram nas duas repetições |
| Acessibilidade em várias telas | Botões, menu, texto maior e VLibras no site em modo de produção, em 13 combinações de navegador e tela: computador (Chrome, Edge, Firefox e Safari), notebook, tablets, iPad em pé e deitado, celulares Android e iPhone, celular de 320 px e celular deitado | Em todas: os botões e o menu cabem na tela, o texto no maior tamanho permitido não cria rolagem para o lado em sete páginas e o VLibras abre com o avatar |
| Segurança (autenticação, autorização e IDOR, XSS, CSRF e CORS, validação, upload e exclusão de imagens e de áudio, privacidade e dados sensíveis no site, geolocalização, cabeçalhos HTTP, limite de requisições e carga) | Auditoria com 115 cenários, cada um com objetivo, requisição, resultado esperado, resultado obtido e evidência (`docs/seguranca/auditoria-de-seguranca.md`) | 115 de 115 aprovados |
| SQL injection | 1.441 pedidos de ataque em 42 parâmetros de consulta e 18 rotas de gravação | Nenhuma injeção funcionou |
| Tempo de resposta | 24 rotas da API, 29 telas e 13 ações medidas (chat em tempo real, publicação com fotos, favoritos, exclusão de conta) | Rotas em até 23 ms, telas prontas em até 1,2 s e mensagem do chat na tela da outra pessoa em 143 ms |
| Site publicado | Conferência no endereço publicado: endereço com http, certificado, cabeçalhos de segurança, cookie de login, login de teste e rotas da conta sem login | O endereço com http vai sozinho para o https; certificado do Let's Encrypt válido até 20/02/2027; cookie só por HTTPS e fora do alcance do JavaScript; login de teste desligado; rotas da conta respondem 401 sem login; a API responde em cerca de 0,6 s, contando a conexão até o servidor nos Estados Unidos |
| Requisições da API durante o desenvolvimento | Testes manuais com Postman e Insomnia | Rotas conferidas pela equipe |
| Responsividade | 17 telas abertas em 360, 768 e 1280 px de largura, conferindo erros, imagens quebradas e rolagem lateral | Nenhum problema encontrado |
| Qualidade do código do front-end | Verificação automática (`npm run lint`) e geração da versão final (`npm run build`) | Sem erros |

Os testes automáticos no navegador foram executados no Chrome, no Edge, no Firefox e no WebKit, que é o motor do Safari. Testes em aparelhos reais da Apple e com usuários da comunidade ficam como próximo passo.

## 6. Resultados alcançados

O grupo estruturou a proposta do DesapegaUai, formalizou sua equipe, identificou o problema, organizou o acompanhamento das tarefas e desenvolveu os artefatos de análise e modelagem: personas, mapa de empatia, protótipos de baixa fidelidade, Termos de Uso e Política de Privacidade, especificação de requisitos do MVP, casos de uso expandidos, diagrama de casos de uso, diagramas de atividades e de estados e gráficos de Burndown das Sprints 2, 3 e 4.

A partir dessa documentação, a Sprint 5 entregou uma versão operacional do sistema, com o código no GitHub e os testes automáticos aprovados. O que ficou pronto:

- Qualquer pessoa pesquisa, filtra e abre anúncios sem cadastro, e vê primeiro os que estão mais perto.
- Quem entra com a conta Google publica anúncios com fotos, favorita, conversa em tempo real com o vendedor, envia fotos pelo chat e recebe avisos.
- Depois da venda, o comprador avalia o vendedor, e a reputação aparece no perfil público dele, junto com os anúncios ativos.
- O usuário escolhe de onde quer receber avisos de anúncios novos e pode denunciar um comportamento indevido pelo chat ou pelo perfil e um anúncio pela página dele.
- Os anúncios e as mensagens passam por moderação, e anúncios com sinal de risco só vão ao ar depois da verificação de posse.
- O usuário compara anúncios, monta uma lista de compras e recebe sugestão de preço ao anunciar.
- Quem não acha o que quer publica um pedido no Procura-se e é avisado quando aparece um anúncio compatível na cidade; quem anuncia fica sabendo que já tem gente procurando.
- Cada anúncio informa como o item pode ser levado, e o vendedor marca como reservado enquanto combina a entrega.
- Quem entra com o e-mail da UFV ou da Univiçosa ganha o selo de vínculo acadêmico, e o perfil mostra a taxa de compromisso nas entregas.
- O usuário pode excluir a própria conta, e os anúncios, as conversas e as fotos saem junto.
- O site se adapta ao computador, ao tablet e ao celular.
- O sistema está publicado na internet, com HTTPS, e pode ser usado de qualquer lugar.
- Qualquer pessoa pode aumentar o texto, ligar o alto contraste e traduzir o site para Libras pelos botões de acessibilidade.

Em relação ao escopo inicial do MVP, a versão entregue foi ampliada com a localização por proximidade, o mapa, as notificações, a avaliação do vendedor, a denúncia de usuário e de anúncio, a moderação, o comparador e a lista de compras, a mensagem programada, as sessões por aparelho, o perfil público do vendedor, o Procura-se, a tag de transporte, o status reservado, os pontos de encontro seguros, o selo de vínculo acadêmico, o compromisso nas entregas e a exclusão de conta. O projeto também foi apresentado em sala (pitch), e o grupo produziu o vídeo de apresentação do sistema e o banner do projeto.

O sistema está publicado em <https://desapegauai.com.br> e pode ser acessado pelo computador ou pelo celular. No desenvolvimento, cada integrante roda o sistema no próprio computador, com o MySQL do XAMPP.

## 7. Dificuldades encontradas

- **Problemas técnicos:** dificuldades na configuração do ambiente de desenvolvimento, na execução da API e na correção de erros no código.
- **Desafios relacionados ao banco de dados:** dificuldades na conexão com o banco de dados e na integração dos dados com a API.
- **Publicação gratuita:** a Railway já não tinha período grátis para a conta do projeto, o Azure para Estudantes não aceitou o e-mail da faculdade e a Oracle Cloud passou a exigir CNPJ no plano gratuito. A primeira publicação foi no plano gratuito da AWS, que aceita CPF e não cobra no cartão. Em 23/11/2026 a AWS suspendeu a conta para uma verificação de cadastro, e o site passou para a conta gratuita da Azure, com o banco começando do zero, porque os dados publicados até ali eram de teste.
- **Organização e divisão de tarefas:** necessidade de organizar as responsabilidades de cada integrante, acompanhar o andamento das atividades e cumprir os prazos estabelecidos para cada Sprint.

Os problemas foram solucionados por meio de pesquisas, testes, correções no código, reuniões e colaboração entre os integrantes, buscando melhorar o desenvolvimento e o funcionamento do sistema.

## 8. Contribuição de cada integrante

As contribuições de cada integrante foram fundamentais para o desenvolvimento do projeto. Cada membro participou de diferentes etapas, do planejamento à implementação das funcionalidades.

| Integrante | Contribuições |
| --- | --- |
| Alice Risso Campos Faria | Participou da elaboração dos relatórios das Sprints e do relatório geral; desenvolveu o vídeo de apresentação do sistema; contribuiu para o desenvolvimento do front-end (tela de login) e para o repositório Git. |
| Anthony Araújo Rocha | Elaborou o mapa de empatia e os casos de uso expandidos; participou das reuniões e do desenvolvimento do back-end, principalmente na busca de anúncios, nas conversas e no chat do sistema; contribuiu com o Git; elaborou os slides da apresentação (pitch) e apresentou o projeto em sala. |
| Henrique Lucrécio Brandão | Participou da elaboração dos gráficos de Burndown, do desenvolvimento do front-end (tela inicial) e da organização do repositório Git; criou e organizou o quadro de tarefas no Trello. |
| João Pedro Fonseca Elias | Elaborou o diagrama de estados do sistema e os Termos de Uso e a Política de Privacidade. |
| Marina Vieira de Abreu | Elaborou o termo de aceite e os requisitos do sistema; participou do desenvolvimento do back-end (anúncios e favoritos); contribuiu com o repositório Git; participou da elaboração dos relatórios das Sprints e do relatório geral; desenvolveu o banner do projeto. |
| Rayanne Fernandes Fideles | Participou da elaboração dos gráficos de Burndown; elaborou o diagrama de atividades; contribuiu para o desenvolvimento do front-end; desenvolveu o protótipo de baixa fidelidade. |
| Rhayane de Freitas Eloi | Contribuiu com a ideia principal do projeto; elaborou as personas e o diagrama de casos de uso; participou do desenvolvimento do front-end e do back-end; realizou a integração entre as duas partes; criou o banco de dados e o repositório Git; organizou o repositório; realizou os testes de implementação e a finalização da versão entregue; publicou o sistema na internet, primeiro na AWS e depois na Azure. |

## 9. Tecnologias e ferramentas utilizadas

| Categoria | Tecnologias e ferramentas |
| --- | --- |
| Linguagem de programação | JavaScript |
| Front-end | React 19 e Vite, com React Router; Leaflet para o mapa; emoji-picker-element para o painel de emojis do chat |
| Back-end | Node.js com Express 5 |
| Tempo real | Socket.IO (chat, avisos e atualização dos anúncios) |
| Banco de dados | MySQL, com gerenciamento pelo phpMyAdmin e ambiente local com XAMPP; MySQL 8 no servidor |
| Hospedagem | Azure (máquina virtual Linux, na conta gratuita) com Ubuntu 24.04; Caddy (HTTPS, com certificado do Let's Encrypt); domínio desapegauai.com.br, registrado no Registro.br |
| Login | Google (Google Identity Services), com sessão em cookie protegido (JWT) e uma sessão por aparelho no banco |
| Imagens, vídeo e áudio | Multer (envio), Sharp (conversão para WebP em vários tamanhos) e FFmpeg (vídeo e áudio do chat) |
| Moderação | Regras próprias para o texto; NSFW.js com TensorFlow.js (WebAssembly) para foto e vídeo, no próprio servidor |
| Avisos no aparelho | Web Push (biblioteca web-push) e service worker |
| Segurança | Helmet, limite de pedidos por tempo, CORS restrito ao endereço do site e conferência de origem nos pedidos que alteram dados |
| Documentação da API | Swagger (OpenAPI), em `/api/docs` |
| Testes | Postman e Insomnia (requisições da API); testes automáticos do Node.js (API) e Playwright (navegador) |
| Prototipação | Figma, para os protótipos e o planejamento visual do sistema |
| Gerenciamento | Trello, para as tarefas e o acompanhamento das Sprints; GitHub, para versionamento, armazenamento e compartilhamento do código |
| Comunicação | WhatsApp e e-mail |
| Documentação e apresentação | Google Docs, Microsoft Word, PowerPoint e Excel |
| Ambiente de desenvolvimento | Visual Studio Code (VS Code) |

## 10. Impacto e contribuição para a comunidade

O DesapegaUai busca facilitar a compra e a venda de produtos usados, oferecendo uma plataforma acessível e prática para conectar pessoas interessadas em vender e adquirir produtos. Como benefícios, espera-se proporcionar economia aos usuários, incentivar o reaproveitamento de produtos e facilitar o acesso a itens com preços mais acessíveis. O projeto contribui socialmente ao incentivar o consumo consciente e economicamente ao possibilitar uma renda extra para os vendedores, promovendo também a redução do desperdício e o aumento da vida útil dos produtos.

Além disso, o DesapegaUai busca promover uma maior interação entre a comunidade, incentivando a negociação de produtos entre pessoas e valorizando o comércio local. Por meio da tecnologia, o sistema torna essas negociações mais simples, organizadas e acessíveis, contribuindo para uma alternativa de consumo mais sustentável e para o aproveitamento de produtos que ainda têm utilidade, mas que muitas vezes ficam sem uso.

## 11. Considerações finais e próximos passos

O desenvolvimento do DesapegaUai permitiu ao grupo aplicar as etapas fundamentais da Engenharia de Software: da identificação de um problema e da compreensão dos usuários à especificação de requisitos, à modelagem do comportamento do sistema, à implementação e aos testes. A organização em Sprints e o uso do Trello contribuíram para estruturar o trabalho coletivo e acompanhar as entregas.

A proposta tem foco local e facilita a reutilização e a negociação de produtos usados em Viçosa e região. A versão entregue cobre todo o caminho de uma negociação: encontrar o produto perto de casa, conversar com o vendedor, combinar a venda e avaliar a experiência.

Próximos passos:

- **Hospedagem depois do período gratuito da Azure**, que termina 12 meses depois do cadastro.
- **Tela de administração** para a equipe analisar as denúncias, que hoje são revisadas por comando.
- **Pausa de anúncio**, prevista no diagrama de estados.
- **Bazar de Mudança:** um anúncio-vitrine com vários itens da mesma casa, data limite e baixa item por item, pensado para o fim de semestre.
- **Avatar do VLibras com a logo do DesapegaUai:** a personalização é gratuita, mas é liberada pelo Governo Federal só para instituições parceiras, e o pedido já foi preparado.
- **Testes em aparelhos reais da Apple** e com usuários da comunidade, agora pelo endereço publicado.

## 12. Referências e materiais do projeto

Materiais produzidos pelo grupo:

- Termo de Aceite e Compromisso de Formação de Grupo – ByteForce.
- Relatórios das Sprints 1, 2, 3 e 4.
- Documento de Requisitos do MVP v1.0 – DesapegaUai.
- Documentação de casos de uso, Termos de Uso e Política de Privacidade.
- Quadro de acompanhamento do projeto no Trello: <https://trello.com/b/duOSoj3f/ads-300-2026-02-desapegauai>.
- Mapa de empatia, protótipos de baixa fidelidade, diagramas e gráficos de Burndown.
- Auditoria de segurança e testes da versão final (`docs/seguranca/auditoria-de-seguranca.md`).
- Passo a passo da publicação (`docs/publicacao.md`).
- Site publicado: <https://desapegauai.com.br>.
- Repositório do projeto no GitHub: <https://github.com/DesapegaUai/DesapegaUai>.

Referências:

- BRASIL. Lei nº 13.709, de 14 de agosto de 2018. Lei Geral de Proteção de Dados Pessoais (LGPD).
- IBGE. Censo Demográfico 2022 e Cadastro Nacional de Endereços para Fins Estatísticos (CNEFE). Disponível em: <https://www.ibge.gov.br>.
- OPENSTREETMAP. Dados de mapas e de ruas. Disponível em: <https://www.openstreetmap.org>.
- Documentação do React. Disponível em: <https://react.dev>.
- Documentação do Express. Disponível em: <https://expressjs.com>.
- Documentação do Socket.IO. Disponível em: <https://socket.io>.
- Documentação do Leaflet. Disponível em: <https://leafletjs.com>.
- LAWSON, Nolan. emoji-picker-element: seletor de emojis leve, em várias línguas. Disponível em: <https://github.com/nolanlawson/emoji-picker-element>.
- GOOGLE. Google Identity Services. Disponível em: <https://developers.google.com/identity>.
- MICROSOFT. Conta gratuita do Azure. Disponível em: <https://azure.microsoft.com/free/>.
- Documentação do Caddy. Disponível em: <https://caddyserver.com/docs/>.
- LET'S ENCRYPT. Certificados HTTPS gratuitos. Disponível em: <https://letsencrypt.org>.
- REGISTRO.BR. Registro de domínios .br. Disponível em: <https://registro.br>.
- DUCKDNS. Endereço gratuito usado antes do domínio próprio. Disponível em: <https://www.duckdns.org>.
- BRASIL. VLibras: tradução de conteúdos digitais para Libras. Disponível em: <https://vlibras.gov.br>.
