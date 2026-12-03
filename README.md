# DesapegaUai

**Compre • Venda • Desapegue**

Plataforma web de classificados locais (um marketplace C2C hiperlocal) para Viçosa e a Zona da Mata mineira. Projeto de Extensão com o tema Cidades Inteligentes.

**Projeto acadêmico** do grupo ByteForce, do curso de Análise e Desenvolvimento de Sistemas da UNIVIÇOSA, nas disciplinas Engenharia de Software I e Projeto Integrador (2º semestre de 2026). Professores: Carlos Henrique Brumatti e Mirella Lopes.

**Site no ar:** [desapegauai.com.br](https://desapegauai.com.br)

**Relatório do projeto:** [RELATORIO.md](RELATORIO.md) e a [versão em PDF de 30/11/2026](docs/relatorio/Relatorio-DesapegaUai-ByteForce.pdf)

**Página de apresentação:** [desapegauai-apresentacao.vercel.app](https://desapegauai-apresentacao.vercel.app) ([código](https://github.com/DesapegaUai/DesapegaUai-apresentacao))

## Tecnologias

| Parte | Tecnologia | Pasta |
| --- | --- | --- |
| Front-end | React + Vite | `frontend/` |
| Back-end (API) | Node.js + Express | `backend/` |
| Banco de dados | MySQL | `backend/database/` |

## Estrutura

```
desapegauai/
├── frontend/              equipe do front-end
│   ├── e2e/               testes no navegador (Playwright)
│   ├── public/            logo, favicon, ícones do app e service worker
│   ├── scripts/           abrir o site no celular e gerar as telas de abertura
│   └── src/
│       ├── pages/         telas do site (uma por arquivo)
│       ├── components/    partes reutilizáveis (cabeçalho, card de anúncio...)
│       ├── services/      chamadas para a API (api.js), tempo real e sessão
│       ├── hooks/         hooks próprios
│       ├── styles/        CSS global e cores da marca
│       └── assets/        imagens e ícones
├── backend/               equipe do back-end
│   ├── database/          scripts SQL do banco e comandos da equipe
│   ├── test/              testes automáticos, Postman e REST Client
│   └── src/
│       ├── routes/        endereços da API
│       ├── controllers/   o que cada rota faz
│       ├── services/      regras de negócio (sessões, moderação, avisos, chat)
│       ├── models/        consultas ao banco (SQL)
│       ├── repositories/  consultas de localização e notificações
│       ├── middlewares/   funções que rodam antes das rotas (login, limites, erros)
│       ├── validations/   conferência dos dados de localização
│       ├── config/        leitura do .env e conexão com o banco
│       ├── docs/          especificação da API (OpenAPI/Swagger)
│       ├── dados/         limites dos municípios da Zona da Mata
│       └── utils/         funções de apoio
├── servidor/              scripts do site publicado (instalar, atualizar, cópia de segurança)
├── docs/
│   ├── publicacao.md      como o site é publicado
│   ├── relatorio/         PDF do relatório, figuras e capturas de tela
│   └── seguranca/         auditoria de segurança, testes e módulos de segurança
├── RELATORIO.md
└── README.md
```

Cada pasta tem o seu README com mais detalhes: [frontend](frontend/README.md) e [backend](backend/README.md).

## O que precisa ter instalado

- [Node.js](https://nodejs.org) na versão LTS (no mínimo a 22.22)
- MySQL 8 ou o MySQL/MariaDB do XAMPP
- Git

## Como rodar no seu computador

1. Clone o repositório (o link está no botão **Code** do GitHub):

   ```bash
   git clone https://github.com/DesapegaUai/DesapegaUai.git
   cd DesapegaUai
   ```

2. Prepare o back-end (terminal 1):

   ```bash
   cd backend
   cp .env.example .env
   npm install
   ```

   Depois de copiar, abra o `backend/.env`:

   - coloque o usuário e a senha do seu MySQL. No XAMPP, normalmente é `root` sem senha, então dá para deixar como está;
   - preencha o `JWT_SEGREDO` (o comando que gera um está no próprio arquivo). Sem ele a API não liga.

3. Crie o banco com os dados de teste e ligue a API:

   ```bash
   npm run banco
   npm run dev
   ```

   O `npm run banco` cria o banco `desapegauai` e as tabelas. Ele apaga o que já estiver nesse banco, então é só para o seu computador.

   Para testar, abra <http://localhost:3333/api/saude>. Tem que aparecer `{"api":"ok","banco":"ok"}`.

4. Rode o front-end (terminal 2):

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

   Abra <http://localhost:5173>. Tem que aparecer a tela inicial, com os anúncios de exemplo.

> Se aparecer `"banco":"sem conexão"`, confira o usuário, a senha e o nome do banco no `backend/.env`.

## Como testar

```bash
cd backend && npm test        # API: use um banco só para os testes
cd frontend && npm run e2e    # navegador: sobe API e site próprios dos testes
```

Os resultados estão na seção 5 do [RELATORIO.md](RELATORIO.md) e em [docs/seguranca](docs/seguranca/auditoria-de-seguranca.md).

## Como publicar

O passo a passo para colocar o site no ar está em [docs/publicacao.md](docs/publicacao.md).

## Como a equipe trabalha

- **Cada equipe mexe só na sua pasta:** o front-end em `frontend/` e o back-end em `backend/`.
- **Ninguém trabalha direto na `main`.** Para cada tarefa, crie uma branch a partir da `main` atualizada:

  ```bash
  git checkout main
  git pull
  git checkout -b front/pagina-inicial
  ```

  No começo do projeto o prefixo era o da equipe (`front/...` ou `back/...`). Depois passou a ser o tipo da mudança: `feat/...`, `ajuste/...`, `correcao/...`, `seguranca/...` ou `docs/...`.

- Faça commits pequenos, com mensagem que diz o que mudou: `feat: cria a página inicial`, `fix: corrige o filtro de preço`, `docs: atualiza o README`.
- Ao terminar, envie a branch com `git push -u origin nome-da-branch` e abra um **Pull Request** para a `main`. Outra pessoa revisa antes do merge.
- Antes de implementar uma rota da API, as duas equipes combinam o endereço, o que ela recebe e o que ela devolve.
- O `.env` nunca vai para o GitHub (ele já está no `.gitignore`). Só o `.env.example` vai.

## Equipe

| Nome | Equipe | GitHub |
| --- | --- | --- |
| Rhayane de Freitas Eloi | Front-end e Back-end | [@devrhayaneads-maker](https://github.com/devrhayaneads-maker) |
| João Pedro | Front-end | [@Jonesevill](https://github.com/Jonesevill) |
| Rayanne Fernandes | Front-end | [@Rayanne-dev](https://github.com/Rayanne-dev) |
| Marina Vieira | Back-end | [@MarinaVieira-dev](https://github.com/MarinaVieira-dev) |
| Alice Campos | Front-end e Back-end | [@alicecamposads-alt](https://github.com/alicecamposads-alt) |
| Anthony Rocha | Back-end | [@rochaAnthony](https://github.com/rochaAnthony) |
| Henrique Lucrécio | Front-end e Back-end | [@henriquelucrecio44-commits](https://github.com/henriquelucrecio44-commits) |
