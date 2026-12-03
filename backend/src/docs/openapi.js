// Documentação OpenAPI 3.0 da API do DesapegaUai. Veja em http://localhost:3333/api/docs
import { RAIOS } from '../utils/geo.js'

const erro = (descricao, exemplo = { erro: 'Mensagem em português.', codigo: 'DADOS_INVALIDOS', status: 400 }) => ({
  description: descricao,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Erro' }, example: exemplo } },
})
const ok = (descricao, schema) => ({ description: descricao, content: { 'application/json': { schema } } })
const ref = (nome) => ({ $ref: `#/components/schemas/${nome}` })
const corpo = (schema, exemplo) => ({ required: true, content: { 'application/json': { schema, ...(exemplo ? { example: exemplo } : {}) } } })
const corpoOpcional = (schema, exemplo) => ({ ...corpo(schema, exemplo), required: false })
// envio com arquivo (multipart/form-data): os campos de texto vão junto
const formulario = (properties, required) => ({ required: true, content: { 'multipart/form-data': { schema: { type: 'object', ...(required ? { required } : {}), properties } } } })
const arquivo = (description) => ({ type: 'string', format: 'binary', description })
const arquivos = (maxItems, description) => ({ type: 'array', maxItems, items: { type: 'string', format: 'binary' }, description })
const query = (name, schema, description, required = false) => ({ in: 'query', name, schema, description, required })
const caminho = (name, description) => ({ in: 'path', name, required: true, schema: { type: 'integer', minimum: 1 }, description })
const login = [{ cookieLogin: [] }]

// atalhos para descrever as respostas
const texto = { type: 'string' }
const inteiro = { type: 'integer' }
const numero = { type: 'number' }
const logico = { type: 'boolean' }
const data = { type: 'string', format: 'date-time' }
const nulo = (schema) => ({ ...schema, nullable: true })
const refOuNulo = (nome) => ({ allOf: [ref(nome)], nullable: true })
const com = (schema, description) => ({ ...schema, description })
const objeto = (properties) => ({ type: 'object', properties })
const lista = (items) => ({ type: 'array', items })
const pagina = (item) => objeto({ itens: lista(item), pagina: inteiro, por_pagina: inteiro, total: inteiro, total_paginas: inteiro })

const E400 = erro('Dados inválidos (campos em "campos")')
const E401 = erro('Sem login', { erro: 'Faça login para continuar.', codigo: 'NAO_AUTENTICADO', status: 401 })
const E403 = erro('Sem permissão', { erro: 'Só o dono pode alterar a localização deste anúncio.', codigo: 'SEM_PERMISSAO', status: 403 })
const E404 = erro('Não encontrado', { erro: 'Anúncio não encontrado.', codigo: 'ANUNCIO_NAO_ENCONTRADO', status: 404 })
const E422 = erro('Fora da Zona da Mata mineira', { erro: 'Essa localização fica fora da Zona da Mata mineira.', codigo: 'FORA_DA_AREA', status: 422 })
const E429 = erro('Muitas requisições', { erro: 'Muitas atualizações de localização em pouco tempo.', codigo: 'MUITAS_REQUISICOES', status: 429 })
const FORA_DA_CONVERSA = erro('Não participa da conversa', { erro: 'Você não participa desta conversa.', codigo: 'SEM_PERMISSAO', status: 403 })
const SEM_CONVERSA = erro('Conversa não encontrada', { erro: 'Conversa não encontrada.', codigo: 'NAO_ENCONTRADO', status: 404 })

const filtrosDaBusca = [
  query('busca', { type: 'string', maxLength: 100 }, 'Palavra-chave no título e na descrição'),
  query('categoria_id', { type: 'integer' }, 'Categoria'),
  query('subcategoria_id', { type: 'string', example: '1,2' }, 'Subcategorias, separadas por vírgula'),
  query('condicao', { type: 'string', example: 'novo,seminovo' }, 'novo, seminovo e/ou usado'),
  query('preco_min', { type: 'number' }, 'Preço mínimo'),
  query('preco_max', { type: 'number' }, 'Preço máximo'),
]
const soDaCidade = query('so_cidade_id', { type: 'integer' }, 'Só os anúncios dessa cidade')
const paginacao = (padrao) => [
  query('pagina', { type: 'integer', minimum: 1 }, 'Página (padrão 1)'),
  query('por_pagina', { type: 'integer', minimum: 1, maximum: 50 }, `Itens por página (padrão ${padrao}, máximo 50)`),
]

// o que a publicação (multipart) e a edição (JSON) do anúncio recebem
const camposDoAnuncio = {
  titulo: { type: 'string', minLength: 3, maxLength: 80, example: 'Bicicleta aro 29' },
  descricao: { type: 'string', minLength: 10, maxLength: 1000, example: 'Bicicleta revisada, com os pneus novos.' },
  preco: { type: 'number', minimum: 0.01, maximum: 99999999.99, example: 850.5, description: 'com ponto e até 2 casas depois dele' },
  categoria_id: { type: 'integer', example: 8 },
  subcategoria_id: { type: 'integer', nullable: true, description: 'da categoria escolhida' },
  bairro_id: { type: 'integer', example: 1 },
  condicao: { type: 'string', enum: ['novo', 'seminovo', 'usado'], description: 'obrigatória, menos em Serviços' },
  forma_entrega: { type: 'string', example: 'retirada,combinar', description: 'retirada e/ou combinar, separadas por vírgula' },
  transporte: { type: 'string', nullable: true, example: 'mochila,carro', description: 'como levar: mochila, carro e/ou carreto, separados por vírgula (Serviços não tem)' },
  localizacao: { type: 'string', maxLength: 120, nullable: true, description: 'ponto de referência, aparece para todos' },
  latitude: { type: 'number' }, longitude: { type: 'number' },
  origem_localizacao: { type: 'string', enum: ['gps', 'manual', 'bairro'], description: 'gps e manual exigem latitude e longitude na cidade do bairro' },
  precisao_m: { type: 'number', minimum: 0, maximum: 100000 },
  rua: { type: 'string', maxLength: 150, description: 'só para o dono' },
  cep: { type: 'string', example: '36570087', description: 'só para o dono' },
}

// denúncia de pessoa, pelo chat ou pelo perfil: os mesmos motivos (controllers/denunciaController.js)
const MOTIVOS_DE_DENUNCIA = ['perfil_falso', 'foto_de_outro', 'golpe', 'suspeito', 'ofensa', 'spam', 'proibido', 'falsificado', 'roubado', 'enganoso', 'outro']
const denunciaDePessoa = (exemplo) => corpo({ type: 'object', required: ['motivo'], properties: { motivo: { type: 'string', enum: MOTIVOS_DE_DENUNCIA }, descricao: { type: 'string', maxLength: 500, description: 'obrigatória quando o motivo é outro' } } }, exemplo)

const conversaAberta = { type: 'object', properties: { conversa: { type: 'object', properties: { id: { type: 'integer' }, anuncio_id: { type: 'integer' }, comprador_id: { type: 'integer' }, criada_em: { type: 'string', format: 'date-time' }, atualizada_em: { type: 'string', format: 'date-time' } } } } }

// o anúncio na conversa e quem está do outro lado
const anuncioDaConversa = { id: inteiro, titulo: texto, preco: numero, status: com(texto, 'ativo, reservado, vendido, em_analise ou verificacao') }
const outroUsuario = objeto({ id: inteiro, nome: texto, foto_url: nulo(texto), ultimo_acesso: nulo(data), online: com(logico, 'está com o site aberto agora') })
const mensagemEnviada = objeto({ mensagem: ref('MensagemEnviada') })
const mensagensFixadas = lista(objeto({
  mensagem_id: inteiro, fixada_por: com(inteiro, 'id de quem fixou'), fixada_em: data, expira_em: com(data, 'quando deixa de ficar fixada'), mensagem: ref('Mensagem'),
}))

export const especificacao = {
  openapi: '3.0.3',
  info: {
    title: 'API do DesapegaUai',
    version: '1.0.0',
    description: [
      'Marketplace de usados da **Zona da Mata mineira** (142 municípios da mesorregião 3112 do IBGE).',
      '',
      '**Autenticação:** login com Google (`POST /api/auth/google`) grava o cookie httpOnly `token` (JWT de 7 dias).',
      '',
      '**Erros:** sempre `{ "erro": "mensagem", "codigo": "CODIGO", "status": 400, "campos": [...] }`.',
      '',
      '**Localização e LGPD:** a coordenada exata do comprador nunca é pública e expira em 30 dias sem atualização;',
      'a do anúncio é própria (não acompanha o vendedor) e, para os outros, só aparece o ponto aproximado',
      '(grade de ~250 m). Distâncias em **linha reta** (Haversine / `ST_Distance_Sphere`).',
    ].join('\n'),
  },
  servers: [{ url: '/', description: 'Esta API' }],
  tags: [
    { name: 'Localização', description: 'Localização do comprador e dos anúncios, busca por proximidade e mapa' },
    { name: 'Locais', description: 'Cidades, bairros, ruas e CEPs da Zona da Mata (IBGE, Censo 2022)' },
    { name: 'Anúncios', description: 'Busca, publicação, edição, fotos, status (disponível, reservado e vendido) e categorias' },
    { name: 'Procura-se', description: 'Pedidos de quem quer comprar algo e o aviso quando aparece um anúncio compatível' },
    { name: 'Comparador e lista de compras', description: 'IA do DesapegaUai (roda no servidor, só com dados públicos dos anúncios): compara os parecidos, dá a nota de custo-benefício de 0 a 10 com o motivo e mantém a lista de compras particular, com aviso quando aparece um anúncio que combina' },
    { name: 'Notificações', description: 'Avisos do sininho, preferências e notificações no aparelho (push)' },
    { name: 'Conversas', description: 'Chat entre quem compra e quem vende: mensagens, fotos, vídeos, denúncia e compromisso nas entregas' },
    { name: 'Avaliações', description: 'Avaliação do vendedor por quem comprou' },
    { name: 'Favoritos', description: 'Anúncios salvos pela pessoa' },
    { name: 'Perfil e login', description: 'Login com Google, sessão, meu perfil, foto, exclusão da conta e o perfil público de outras pessoas' },
    { name: 'Sistema', description: 'Situação da API e do banco' },
  ],
  components: {
    securitySchemes: { cookieLogin: { type: 'apiKey', in: 'cookie', name: 'token' } },
    schemas: {
      Erro: {
        type: 'object', required: ['erro', 'codigo', 'status'],
        properties: { erro: { type: 'string' }, codigo: { type: 'string' }, status: { type: 'integer' }, campos: { type: 'array', items: { type: 'string' } } },
      },
      Coordenadas: {
        type: 'object', required: ['latitude', 'longitude'],
        properties: { latitude: { type: 'number', minimum: -90, maximum: 90, example: -20.7547 }, longitude: { type: 'number', minimum: -180, maximum: 180, example: -42.8819 } },
      },
      Local: { type: 'object', properties: { id: { type: 'integer' }, nome: { type: 'string' } } },
      CidadeComUf: objeto({ id: inteiro, nome: texto, uf: com(texto, 'sempre MG') }),
      LocalizacaoDoUsuario: {
        type: 'object', nullable: true,
        properties: {
          latitude: { type: 'number' }, longitude: { type: 'number' },
          precisao_m: { type: 'number', nullable: true, description: 'precisão do GPS, em metros' },
          origem: { type: 'string', enum: ['gps', 'manual'] },
          capturada_em: { type: 'string', format: 'date-time' }, atualizada_em: { type: 'string', format: 'date-time' },
          expira_em: { type: 'string', format: 'date-time', description: 'retenção de 30 dias sem atualização' },
          desatualizada: { type: 'boolean', description: 'GPS com mais de 30 minutos: peça atualização (RN-LOC-012)' },
          idade_min: { type: 'integer' },
          cidade: ref('CidadeComUf'), bairro: { allOf: [ref('Local')], nullable: true },
        },
      },
      RegistrarLocalizacao: {
        oneOf: [
          {
            type: 'object', title: 'GPS', required: ['latitude', 'longitude'],
            properties: {
              origem: { type: 'string', enum: ['gps'] }, latitude: { type: 'number' }, longitude: { type: 'number' },
              precisao_m: { type: 'number', minimum: 0, maximum: 100000 },
              capturada_em: { oneOf: [{ type: 'string', format: 'date-time' }, { type: 'integer', description: 'ms (timestamp do GPS)' }] },
            },
          },
          {
            type: 'object', title: 'Manual', required: ['origem'],
            properties: { origem: { type: 'string', enum: ['manual'] }, cidade_id: { type: 'integer' }, bairro_id: { type: 'integer' }, latitude: { type: 'number' }, longitude: { type: 'number' } },
          },
        ],
      },
      ResultadoLocalizacao: {
        type: 'object',
        properties: {
          localizacao: ref('LocalizacaoDoUsuario'),
          atualizada: { type: 'boolean', description: 'false quando a mudança foi menor que 50 m (nada gravado)' },
          criada: { type: 'boolean' }, motivo: com(texto, 'só vem quando nada foi gravado'),
        },
      },
      Preferencias: {
        type: 'object',
        properties: {
          raio_km: { type: 'integer', minimum: 1, maximum: 300, example: 5 }, modo: { type: 'string', enum: ['gps', 'manual'] },
          compartilhar_localizacao: { type: 'boolean' }, cidade_manual: { allOf: [ref('Local')], nullable: true },
          bairro_manual: { allOf: [ref('Local')], nullable: true },
          atualizada_em: nulo(data),
        },
      },
      Foto: objeto({ id: inteiro, ordem: com(inteiro, '0 é a capa'), pequena: com(texto, 'endereço da foto em WebP, 400 px'), media: com(texto, '800 px'), grande: com(texto, '1600 px') }),
      CardDoAnuncio: {
        type: 'object', description: 'o anúncio como aparece nas listas; os campos com null são de rascunho (condicao e transporte também em Serviços)',
        properties: {
          id: inteiro, titulo: nulo(texto), preco: nulo(numero), condicao: { type: 'string', nullable: true, enum: ['novo', 'seminovo', 'usado', null] },
          transporte: { type: 'string', nullable: true, example: 'mochila,carro', description: 'como levar, uma ou mais opções separadas por vírgula: mochila (cabe na mochila), carro (cabe em carro de aplicativo), carreto (precisa de carreto)' },
          status: { type: 'string', enum: ['rascunho', 'ativo', 'reservado', 'vendido', 'em_analise', 'verificacao'] },
          data_publicacao: nulo(data), atualizado_em: com(data, 'da última edição; sem edição, a da publicação'),
          categoria_id: nulo(inteiro), categoria_slug: nulo({ type: 'string', example: 'eletronicos' }),
          bairro: nulo(texto), cidade: nulo(texto), uf: nulo(texto), foto_capa: refOuNulo('Foto'), favoritado: com(logico, 'por quem está logado'),
        },
      },
      CardComDistancia: {
        allOf: [
          ref('CardDoAnuncio'),
          {
            type: 'object',
            properties: {
              status: { type: 'string', enum: ['ativo', 'reservado'], description: 'reservado continua na busca' },
              distancia_km: { type: 'number', description: 'em linha reta, 100 m de resolução' },
              localizacao_aproximada: ref('Coordenadas'),
              localizacao_origem: { type: 'string', enum: ['gps', 'manual', 'bairro'] },
            },
          },
        ],
      },
      MeuAnuncio: {
        allOf: [
          ref('CardDoAnuncio'),
          objeto({ visualizacoes: inteiro, total_favoritos: inteiro, campos_faltando: com(lista(texto), 'no rascunho, o que falta para publicar (fotos, titulo, categoria_id...); nos outros, vazio') }),
        ],
      },
      PontoDoAnuncio: {
        type: 'object',
        properties: {
          aproximada: com(logico, 'sempre true: latitude e longitude são o ponto aproximado'), latitude: numero, longitude: numero,
          raio_aproximacao_m: com(nulo(inteiro), 'null quando o ponto é o centro do bairro'), origem: { type: 'string', enum: ['gps', 'manual', 'bairro'] },
          cidade: ref('CidadeComUf'), bairro: ref('Local'), atualizada_em: data,
          exata: com(objeto({ latitude: numero, longitude: numero, precisao_m: nulo(numero) }), 'só para o dono'),
          rua: com(nulo(texto), 'só para o dono'), cep: com(nulo(texto), 'só para o dono'),
        },
      },
      Verificacao: {
        type: 'object', description: 'a verificação de posse que o anúncio está esperando (só a dona vê)',
        properties: {
          id: inteiro, codigo: { type: 'string', example: 'DU-4827' }, sinais: lista({ type: 'string', enum: ['foto_repetida', 'preco_muito_baixo'] }),
          motivos: com(lista(texto), 'os sinais em linguagem simples'), criada_em: data, expira_em: com(data, '7 dias'), vencida: logico,
        },
      },
      Vendedor: objeto({ id: inteiro, nome: texto, foto_url: nulo(texto), criado_em: com(data, 'membro desde'), vinculo_academico: com(logico, 'o selo; o e-mail não sai') }),
      Anuncio: {
        type: 'object', description: 'os campos com null são de rascunho; condicao e transporte também são null em Serviços',
        properties: {
          id: inteiro, titulo: nulo(texto), descricao: nulo(texto), preco: nulo(numero),
          condicao: { type: 'string', nullable: true, enum: ['novo', 'seminovo', 'usado', null] },
          forma_entrega: nulo({ type: 'string', example: 'retirada,combinar' }), transporte: nulo({ type: 'string', example: 'mochila,carro' }),
          localizacao: com(nulo(texto), 'ponto de referência'),
          status: { type: 'string', enum: ['rascunho', 'ativo', 'reservado', 'vendido', 'em_analise', 'verificacao'] },
          visualizacoes: com(inteiro, 'sem contar as do dono'), data_publicacao: nulo(data), atualizado_em: com(nulo(data), 'null se nunca foi editado'),
          categoria_id: nulo(inteiro), categoria: nulo(texto), categoria_slug: nulo(texto), subcategoria_id: nulo(inteiro), subcategoria: nulo(texto),
          bairro_id: nulo(inteiro), bairro: nulo(texto), cidade_id: nulo(inteiro), cidade: nulo(texto), uf: nulo(texto),
          vendedor: ref('Vendedor'), fotos: com(lista(ref('Foto')), 'a primeira é a capa'),
          favoritado: logico, eh_meu: logico, localizacao_anuncio: refOuNulo('PontoDoAnuncio'),
          historico_preco: com(lista(objeto({ preco: numero, em: data })), 'cada mudança de preço; vazio no rascunho'),
          baixou: com(nulo(objeto({ de: numero, para: numero, diferenca: numero, em: data })), 'por 30 dias depois de uma queda de preço'),
          verificacao: com(refOuNulo('Verificacao'), 'só vem para a dona, quando o anúncio espera a verificação de posse'),
        },
      },
      UsuarioDaSessao: objeto({ id: inteiro, nome: texto, email: texto, foto_url: nulo(texto) }),
      Compromisso: objeto({ respostas: com(inteiro, 'quantas respostas a pessoa recebeu'), compareceu: inteiro, taxa: com(nulo(inteiro), 'em %; null sem respostas') }),
      MeuPerfil: objeto({
        id: inteiro, nome: texto, email: texto, foto_url: nulo(texto), telefone: com(nulo(texto), 'só números'), bio: nulo(texto), criado_em: com(data, 'membro desde'), ultimo_acesso: nulo(data),
        total_anuncios_ativos: com(inteiro, 'ativos e reservados'), total_favoritos: inteiro, total_conversas: inteiro, vinculo_academico: logico, compromisso: ref('Compromisso'),
      }),
      PerfilPublico: objeto({
        id: inteiro, nome: texto, foto_url: nulo(texto), bio: nulo(texto), criado_em: com(data, 'membro desde'), ultimo_acesso: nulo(data),
        total_anuncios_ativos: com(inteiro, 'ativos e reservados'), total_vendidos: inteiro, vinculo_academico: logico, online: logico, compromisso: ref('Compromisso'),
      }),
      Mensagem: {
        type: 'object', description: 'a apagada para todos vem com texto vazio e sem foto, vídeo e áudio',
        properties: {
          id: inteiro, conversa_id: inteiro, remetente_id: inteiro, texto: com(texto, 'na foto e no vídeo é a legenda'),
          foto: nulo(objeto({ pequena: com(texto, '480 px'), grande: com(texto, '1600 px') })), video: nulo(objeto({ url: texto })),
          audio: nulo(objeto({ url: texto, segundos: nulo(inteiro), ondas: com(texto, 'um caractere por barrinha, de "0" (silêncio) a "v" (fala alta)') })),
          enviada_em: data, lida: logico, entregue: com(logico, 'chegou no aparelho da outra pessoa'), editada: logico, apagada: logico,
        },
      },
      MinhaMensagem: { allOf: [ref('Mensagem'), objeto({ minha: com(logico, 'fui eu que enviei') })] },
      MensagemEnviada: { allOf: [ref('MinhaMensagem'), objeto({ remetente: objeto({ id: inteiro, nome: texto, foto_url: nulo(texto) }) })] },
      Programada: objeto({ id: inteiro, conversa_id: inteiro, texto, enviar_em: data, criada_em: data }),
      Denuncia: objeto({
        id: inteiro, conversa_id: com(nulo(inteiro), 'null na denúncia feita pelo perfil'), denunciado_id: inteiro,
        motivo: { type: 'string', enum: MOTIVOS_DE_DENUNCIA }, descricao: nulo(texto), situacao: com(texto, 'aberta até a equipe revisar'), criada_em: data,
      }),
      DenunciaDeAnuncio: objeto({ id: inteiro, motivo: texto, criada_em: data }),
      Comparecimento: objeto({ id: inteiro, compareceu: logico, criado_em: data }),
      Avaliacao: objeto({
        id: inteiro, conversa_id: com(nulo(inteiro), 'não vem na lista pública do usuário'), avaliador_id: inteiro, avaliado_id: inteiro, avaliador_nome: texto, avaliador_foto: nulo(texto), avaliado_nome: texto,
        anuncio_titulo: texto, nota: { type: 'integer', minimum: 1, maximum: 5 }, qualidades: lista({ type: 'string', enum: ['respondeu_rapido', 'como_anunciado', 'pontual', 'educado', 'negociacao_facil'] }),
        comentario: nulo(texto), criado_em: data, minha: com(logico, 'fui eu que fiz (na lista pública vem sempre false)'),
      }),
      Procura: objeto({
        id: inteiro, titulo: texto, criada_em: data, categoria_id: nulo(inteiro), categoria: nulo(texto), categoria_slug: nulo(texto),
        bairro_id: inteiro, bairro: texto, cidade_id: inteiro, cidade: texto, preco_max: nulo(numero),
        usuario: objeto({ id: inteiro, nome: texto, foto_url: nulo(texto), vinculo_academico: logico }), eh_minha: logico,
      }),
      TipoDeProduto: com(objeto({ nome: { type: 'string', example: 'Bicicleta' }, plural: texto, genero: { type: 'string', enum: ['a', 'o'] }, variante: com(nulo(texto), 'ex.: infantil') }), 'o produto que a IA reconheceu'),
      AnuncioComparado: {
        type: 'object',
        properties: {
          id: inteiro, titulo: texto, preco: numero, condicao: nulo(texto), status: { type: 'string', enum: ['ativo', 'reservado'] }, categoria_slug: texto,
          bairro: texto, cidade: texto, uf: texto, foto_capa: refOuNulo('Foto'), favoritado: logico, distancia_km: com(nulo(numero), 'null sem referência de local'),
          total_fotos: inteiro, descricao_completa: com(logico, 'descrição com 120 letras ou mais'), localizacao: nulo(texto), forma_entrega: nulo(texto), transporte: nulo(texto),
          vendedor: nulo(objeto({ id: inteiro, nome: texto, foto_url: nulo(texto), vinculo_academico: logico, avaliacao: objeto({ media: nulo(numero), total: inteiro }) })),
          caracteristicas: lista(texto), atencao: com(lista(texto), 'defeitos que o vendedor cita'),
          faixa: com(objeto({ tipo: { type: 'string', enum: ['abaixo', 'media', 'acima'] }, diferenca: com(numero, 'em reais, até a média') }), 'o preço perto da média do grupo'),
          partes: com(objeto({ preco: numero, estado: numero, caracteristicas: numero, informacoes: numero, distancia: numero }), 'de 0 a 100 em cada critério'),
          nota: com(numero, 'custo-benefício de 0 a 10'), motivo: texto, melhor: logico,
        },
      },
      Comparacao: objeto({
        tipo: refOuNulo('TipoDeProduto'), precos: nulo(objeto({ menor: numero, media: numero, maior: numero })), total: inteiro, anuncios: lista(ref('AnuncioComparado')),
        fora: com(lista(objeto({ id: inteiro, titulo: nulo(texto), motivo: texto })), 'os que ficaram fora da conta'),
      }),
      ItemDaLista: objeto({ id: inteiro, texto, cidade_id: nulo(inteiro), comprado: logico, criado_em: data, entendi: com(lista(texto), 'o que a IA entendeu do texto') }),
      ItemDaListaComAnuncios: objeto({
        id: inteiro, texto, comprado: logico, criado_em: data, entendi: lista(texto), total: com(inteiro, 'quantos anúncios combinam'), menor_preco: nulo(numero),
        anuncios: com(lista(objeto({
          id: inteiro, titulo: texto, preco: numero, condicao: nulo(texto), status: texto, categoria_slug: texto, bairro: texto, cidade: texto, foto_capa: refOuNulo('Foto'),
          distancia_km: nulo(numero), nota: numero, motivo: texto, melhor: logico,
        })), 'até 3, o melhor custo-benefício primeiro'),
      }),
      PreferenciasDeAviso: objeto({
        anuncios: logico, mensagens: logico, raio_km: com(nulo(inteiro), 'null avisa de qualquer distância'), cidade: refOuNulo('Local'), bairro: refOuNulo('Local'),
        push: objeto({ configurado: com(logico, 'o servidor tem as chaves do push'), chave_publica: nulo(texto), aparelhos: com(inteiro, 'quantos aparelhos inscritos') }),
      }),
      ResultadoProximos: {
        type: 'object',
        properties: {
          origem: {
            type: 'object', description: 'de onde a distância foi medida',
            properties: {
              tipo: { type: 'string', enum: ['coordenadas', 'localizacao_atual', 'bairro', 'cidade'] }, latitude: numero, longitude: numero, precisao_m: nulo(numero),
              cidade: objeto({ id: inteiro, nome: texto, uf: com(texto, 'só na localizacao_atual') }), bairro: refOuNulo('Local'),
              desatualizada: com(logico, 'só na localizacao_atual'), capturada_em: com(data, 'só na localizacao_atual'),
            },
          },
          raio_km: { type: 'integer' }, raios_sugeridos: lista(ref('Raio')),
          ordenar: { type: 'string' }, pagina: { type: 'integer' }, por_pagina: { type: 'integer' },
          total: { type: 'integer' }, total_paginas: { type: 'integer' },
          mensagem: { type: 'string', nullable: true, description: 'quando não há anúncios no raio' },
          busca_corrigida: { type: 'string', nullable: true, description: 'a busca perdoa erro de digitação: quando alguma palavra foi trocada pela mais parecida que existe nos anúncios, o texto que valeu ("geladeira zorbax" para quem escreveu "geladera zorbax"); senão, null' },
          ampliar: com(nulo(objeto({ raio_km: inteiro, total: inteiro })), 'quando não há anúncios no raio: o menor raio maior que tem'),
          distancia: com(texto, 'sempre "em linha reta"'),
          itens: { type: 'array', items: ref('CardComDistancia') },
        },
      },
      Raio: objeto({ km: inteiro, objetivo: { type: 'string', example: 'Busca local' } }),
      LocalizacaoDoAnuncio: objeto({ anuncio_id: inteiro, eh_meu: logico, localizacao: refOuNulo('PontoDoAnuncio') }),
      DefinirLocalizacaoDoAnuncio: {
        type: 'object',
        properties: {
          origem: { type: 'string', enum: ['gps', 'manual', 'bairro'], description: 'gps/manual exigem latitude e longitude na cidade do bairro' },
          latitude: { type: 'number' }, longitude: { type: 'number' }, precisao_m: { type: 'number' },
          bairro_id: { type: 'integer', description: 'sem ele, usa o bairro atual do anúncio (ou o do ponto)' },
          rua: { type: 'string', maxLength: 150 }, cep: { type: 'string', example: '36570087' },
        },
      },
      Endereco: {
        type: 'object',
        properties: {
          dentro_da_area: { type: 'boolean' }, precisao: { type: 'string', enum: ['rua', 'bairro', 'cidade'] },
          cidade: objeto({ id: inteiro, nome: texto, uf: texto, codigo_ibge: inteiro }),
          bairro: nulo(objeto({ id: inteiro, nome: texto, distrito: nulo(texto), rural: logico })), rua: { type: 'string', nullable: true },
          cep: { type: 'string', nullable: true },
          fonte: objeto({ rua: { type: 'string', nullable: true, enum: ['ibge', 'openstreetmap', null] }, bairro: { type: 'string', nullable: true, enum: ['ibge', null] } }),
        },
      },
      Notificacao: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          tipo: {
            type: 'string',
            enum: ['novo_anuncio', 'nova_avaliacao', 'procura_atendida', 'lista_compras', 'queda_preco', 'anuncio_em_analise', 'anuncio_liberado', 'anuncio_removido', 'novo_acesso', 'acesso_suspeito'],
            description: 'novo_anuncio (perto ou na cidade escolhida), nova_avaliacao, procura_atendida (Procura-se), lista_compras (item da lista), queda_preco (favorito que baixou), anuncio_em_analise, anuncio_liberado e anuncio_removido (revisão da equipe), novo_acesso e acesso_suspeito (segurança da conta)',
          },
          anuncio_id: { type: 'integer', nullable: true },
          titulo: { type: 'string' }, texto: { type: 'string' }, lida: { type: 'boolean' }, criada_em: { type: 'string', format: 'date-time' },
          anuncio_status: com(nulo(texto), 'como o anúncio está agora'), foto: com(nulo(texto), 'a capa do anúncio, 400 px'),
        },
      },
    },
  },
  paths: {
    '/api/localizacao/atual': {
      post: {
        tags: ['Localização'], summary: 'Registrar localização atual', security: login,
        description: 'GPS (com consentimento do usuário, no front) ou manual (cidade e bairro). Valida as coordenadas e a área. Liga o compartilhamento.',
        requestBody: corpo(ref('RegistrarLocalizacao'), { latitude: -20.7547, longitude: -42.8819, precisao_m: 15, capturada_em: '2026-11-20T22:00:00Z' }),
        responses: { 201: ok('Registrada', ref('ResultadoLocalizacao')), 200: ok('Já existia: atualizada ou sem mudança significativa', ref('ResultadoLocalizacao')), 400: E400, 401: E401, 422: E422, 429: E429 },
      },
      get: {
        tags: ['Localização'], summary: 'Consultar a minha localização', security: login,
        responses: { 200: ok('Localização (ou null)', { type: 'object', properties: { localizacao: ref('LocalizacaoDoUsuario') } }), 401: E401 },
      },
      patch: {
        tags: ['Localização'], summary: 'Atualizar a minha localização', security: login,
        description: 'Não grava mudança menor que 50 m sem melhora de precisão; recusa duas gravações em menos de 2 s (429).',
        requestBody: corpo(ref('RegistrarLocalizacao')),
        responses: { 200: ok('Atualizada', ref('ResultadoLocalizacao')), 400: E400, 401: E401, 404: E404, 422: E422, 429: E429 },
      },
      delete: {
        tags: ['Localização'], summary: 'Remover a localização guardada (revogar compartilhamento)', security: login,
        responses: { 204: { description: 'Removida' }, 401: E401 },
      },
    },
    '/api/localizacao/preferencias': {
      get: { tags: ['Localização'], summary: 'Preferências de localização', security: login, responses: { 200: ok('Preferências', ref('Preferencias')), 401: E401 } },
      put: {
        tags: ['Localização'], summary: 'Alterar raio padrão, modo, compartilhamento e referência manual', security: login,
        requestBody: corpo({ type: 'object', properties: { raio_km: { type: 'integer' }, modo: { type: 'string' }, compartilhar_localizacao: { type: 'boolean' }, cidade_id: { type: 'integer' }, bairro_id: { type: 'integer' } } }, { raio_km: 10, modo: 'manual', cidade_id: 1, bairro_id: 2 }),
        responses: { 200: ok('Preferências salvas', ref('Preferencias')), 400: E400, 401: E401 },
      },
    },
    '/api/localizacao/proximos': {
      get: {
        tags: ['Localização'], summary: 'Buscar anúncios próximos',
        description: 'Só anúncios ativos, dentro do raio, com a distância de cada um, ordenados por proximidade (ou outra ordem). O filtro e a ordenação são feitos no MySQL.',
        parameters: [
          query('latitude', { type: 'number' }, 'Origem: GPS do aparelho (não é guardado)'),
          query('longitude', { type: 'number' }, 'Origem: GPS do aparelho'),
          query('origem', { type: 'string', enum: ['atual'] }, 'Usar a localização guardada (login)'),
          query('bairro_id', { type: 'integer' }, 'Origem manual: centro do bairro'),
          query('cidade_id', { type: 'integer' }, 'Origem manual: sede da cidade'),
          query('raio_km', { type: 'integer', minimum: 1, maximum: 300 }, `Raio. Sugeridos: ${RAIOS.map((r) => r.km).join(', ')} km`),
          query('ordenar', { type: 'string', enum: ['proximos', 'recentes', 'menor_preco', 'maior_preco'] }, 'Padrão: proximos'),
          ...filtrosDaBusca, soDaCidade,
          query('pagina', { type: 'integer', minimum: 1 }, 'Página'),
          query('por_pagina', { type: 'integer', minimum: 1, maximum: 50 }, 'Máximo 50'),
        ],
        responses: { 200: ok('Anúncios próximos', ref('ResultadoProximos')), 400: E400, 422: E422, 429: E429 },
      },
    },
    '/api/localizacao/mapa': {
      get: {
        tags: ['Localização'], summary: 'Marcadores do mapa na área visível',
        parameters: [query('bbox', { type: 'string', example: '-42.95,-20.80,-42.80,-20.70' }, 'lng_min,lat_min,lng_max,lat_max', true), query('limite', { type: 'integer', maximum: 500 }, 'Padrão 300'), ...filtrosDaBusca, soDaCidade],
        responses: { 200: ok('Marcadores (ponto aproximado)', objeto({
          total: com(inteiro, 'na área visível'), exibidos: inteiro, limite: inteiro, raio_aproximacao_m: inteiro,
          marcadores: lista(objeto({ id: inteiro, titulo: texto, preco: numero, categoria_id: inteiro, latitude: numero, longitude: numero, bairro: texto, cidade: texto, foto: com(nulo(texto), 'a capa, 400 px') })),
        })), 400: E400 },
      },
    },
    '/api/localizacao/distancia': {
      get: {
        tags: ['Localização'], summary: 'Distância entre dois pontos (ou até um anúncio)',
        parameters: [
          query('de_latitude', { type: 'number' }, 'Ponto de partida (ou a localização guardada)'), query('de_longitude', { type: 'number' }, ''),
          query('para_latitude', { type: 'number' }, 'Ponto de chegada'), query('para_longitude', { type: 'number' }, ''),
          query('anuncio_id', { type: 'integer' }, 'Ou: até o ponto aproximado deste anúncio'),
        ],
        responses: { 200: ok('Distância em linha reta', objeto({
          distancia_km: numero, distancia_m: com(inteiro, 'só entre dois pontos'), metodo: com(texto, 'sempre haversine'),
          ate: objeto({ tipo: { type: 'string', enum: ['ponto', 'anuncio'] }, id: com(inteiro, 'só até um anúncio'), aproximado: com(logico, 'só até um anúncio') }),
        })), 400: E400, 404: E404 },
      },
    },
    '/api/localizacao/endereco': {
      get: {
        tags: ['Localização'], summary: 'Coordenada para endereço aproximado (cidade, bairro, rua, CEP)',
        description: 'Base local do IBGE e, para a rua exata, o OpenStreetMap (Nominatim, 1 pedido/s, com cache). Nada é guardado.',
        parameters: [query('latitude', { type: 'number' }, '', true), query('longitude', { type: 'number' }, '', true)],
        responses: { 200: ok('Endereço', ref('Endereco')), 400: E400, 422: E422, 429: E429 },
      },
    },
    '/api/localizacao/sugestoes': {
      get: {
        tags: ['Localização'], summary: 'Sugerir regiões (por nome ou perto de um ponto)',
        parameters: [query('busca', { type: 'string', minLength: 2 }, 'Nome de cidade ou bairro'), query('latitude', { type: 'number' }, ''), query('longitude', { type: 'number' }, '')],
        responses: { 200: ok('Sugestões', objeto({
          sugestoes: lista(objeto({
            tipo: { type: 'string', enum: ['cidade', 'bairro'] }, id: inteiro, nome: texto, distrito: nulo(texto), rural: logico, cidade_id: inteiro, cidade: texto, uf: texto,
            distancia_km: com(numero, 'só na busca perto de um ponto'),
          })),
        })), 400: E400 },
      },
    },
    '/api/localizacao/raios': { get: { tags: ['Localização'], summary: 'Raios sugeridos e limites', responses: { 200: ok('Raios', objeto({ raios: lista(ref('Raio')), minimo_km: inteiro, maximo_km: inteiro, padrao_km: inteiro })) } } },
    '/api/localizacao/cep/{cep}': {
      get: {
        tags: ['Localização'], summary: 'CEP para rua, bairro e cidade (Zona da Mata)',
        parameters: [{ in: 'path', name: 'cep', required: true, schema: { type: 'string', example: '36570087' } }],
        responses: { 200: ok('Local do CEP', objeto({
          cep: texto, cep_de_rua: com(logico, 'false quando a cidade tem um CEP só'), rua: nulo(texto), bairro: refOuNulo('Local'), cidade: ref('CidadeComUf'), latitude: numero, longitude: numero,
        })), 400: E400, 404: E404 },
      },
    },
    '/api/localizacao/anuncios/{id}': {
      get: {
        tags: ['Localização'], summary: 'Localização de um anúncio',
        description: 'Para os outros: só o ponto aproximado, bairro e cidade. Para o dono: também o ponto exato, a rua e o CEP. Rascunho de outra pessoa: 404.',
        parameters: [caminho('id', 'Id do anúncio')],
        responses: { 200: ok('Localização', ref('LocalizacaoDoAnuncio')), 404: E404 },
      },
      post: {
        tags: ['Localização'], summary: 'Registrar a localização do anúncio (só o dono)', security: login,
        parameters: [caminho('id', 'Id do anúncio')], requestBody: corpo(ref('DefinirLocalizacaoDoAnuncio')),
        responses: { 201: ok('Registrada', ref('LocalizacaoDoAnuncio')), 400: E400, 401: E401, 403: E403, 404: E404, 409: erro('Já tem localização (use PATCH)'), 422: E422 },
      },
      patch: {
        tags: ['Localização'], summary: 'Atualizar a localização do anúncio (só o dono)', security: login,
        parameters: [caminho('id', 'Id do anúncio')], requestBody: corpo(ref('DefinirLocalizacaoDoAnuncio'), { origem: 'gps', latitude: -20.7561, longitude: -42.8789, precisao_m: 12 }),
        responses: { 200: ok('Atualizada', ref('LocalizacaoDoAnuncio')), 400: E400, 401: E401, 403: E403, 404: E404, 422: E422 },
      },
    },
    '/api/cidades': { get: { tags: ['Locais'], summary: 'Os 142 municípios da Zona da Mata', responses: { 200: ok('Cidades', lista(objeto({ id: inteiro, nome: texto, uf: texto, codigo_ibge: inteiro, latitude: numero, longitude: numero, cep_geral: com(nulo(texto), 'da cidade com um CEP só') }))) } } },
    '/api/cidades/{id}/bairros': { get: { tags: ['Locais'], summary: 'Bairros e localidades da cidade', parameters: [caminho('id', 'Id da cidade'), query('busca', { type: 'string' }, 'Filtra pelo nome')], responses: { 200: ok('Bairros', lista(objeto({ id: inteiro, nome: texto, distrito: com(nulo(texto), 'quando não é o da sede'), rural: logico, latitude: numero, longitude: numero }))), 404: E404 } } },
    '/api/cidades/{id}/ruas': { get: { tags: ['Locais'], summary: 'Ruas da cidade com CEP (autocompletar)', parameters: [caminho('id', 'Id da cidade'), query('busca', { type: 'string' }, 'Parte do nome'), query('bairro_id', { type: 'integer' }, ''), query('limite', { type: 'integer', maximum: 50 }, '')], responses: { 200: ok('Ruas', lista(objeto({ id: inteiro, nome: texto, cep: nulo(texto), numero_min: nulo(inteiro), numero_max: nulo(inteiro), bairro_id: nulo(inteiro), bairro: nulo(texto) }))), 404: E404 } } },
    '/api/anuncios': {
      get: { tags: ['Anúncios'], summary: 'Busca (com distância a partir da cidade ou das coordenadas)', parameters: [query('cidade_id', { type: 'integer' }, 'Padrão 1 (Viçosa)'), query('latitude', { type: 'number' }, ''), query('longitude', { type: 'number' }, ''), query('distancia_max', { type: 'number' }, 'km'), query('ordenar', { type: 'string', enum: ['recentes', 'menor_preco', 'maior_preco', 'proximos'] }, ''), query('bairro_id', { type: 'string', example: '1,2' }, 'Bairros, separados por vírgula'), ...filtrosDaBusca, ...paginacao(12)], responses: { 200: ok('Página de anúncios', pagina(ref('CardComDistancia'))) } },
      post: {
        tags: ['Anúncios'], summary: 'Publicar (multipart, fotos no campo fotos). Ao publicar: declaracao_posse=true (400 DECLARACAO_NECESSARIA sem ela), descrição de 10 a 1.000 letras, sem links (422 LINK_NAO_PERMITIDO), sem golpe nem produto proibido (422 CONTEUDO_PROIBIDO), sem duas fotos iguais (400 FOTO_REPETIDA), sem anúncio igual no ar (409 ANUNCIO_DUPLICADO) e até 10 por hora e 30 por dia (429 MUITOS_ANUNCIOS). Com sinal de risco (foto igual à de outro anúncio, preço muito abaixo dos parecidos), o anúncio volta com status verificacao e o objeto verificacao (código para a foto de verificação). Aceita forma_entrega (retirada, combinar) e transporte (mochila, carro, carreto) com uma ou mais opções separadas por vírgula, e latitude, longitude, origem_localizacao, rua, cep e precisao_m', security: login,
        requestBody: formulario({
          status: { type: 'string', enum: ['ativo', 'rascunho'], default: 'ativo', description: 'rascunho guarda sem publicar, e basta um campo preenchido. Para publicar são obrigatórios: fotos, titulo, descricao, preco, categoria_id, bairro_id, condicao (menos em Serviços), forma_entrega e declaracao_posse' },
          declaracao_posse: { type: 'boolean', description: 'o produto é seu (ou você tem autorização) e pode ser vendido' },
          fotos: arquivos(8, 'JPG, PNG ou WebP de até 8 MB cada, no máximo 8'),
          ...camposDoAnuncio,
        }),
        responses: {
          201: ok('Anúncio', ref('Anuncio')), 400: E400, 401: E401,
          409: erro('Anúncio igual já no ar', { erro: 'Você já tem um anúncio igual no ar: "Bicicleta aro 29". Edite o que já existe em vez de publicar de novo.', codigo: 'ANUNCIO_DUPLICADO', status: 409 }),
          422: E422,
          429: erro('Muitos anúncios em pouco tempo', { erro: 'Você já publicou muitos anúncios em pouco tempo (até 10 por hora e 30 por dia). Espere um pouco para publicar de novo.', codigo: 'MUITOS_ANUNCIOS', status: 429 }),
        },
      },
    },
    '/api/anuncios/{id}': {
      get: { tags: ['Anúncios'], summary: 'Detalhe (com localizacao_anuncio aproximada; exata só para o dono). O vendedor vem com vinculo_academico (verdadeiro ou falso), sem e-mail. historico_preco traz cada mudança de preço ({ preco, em }) e baixou ({ de, para, diferenca, em }) aparece por 30 dias depois de uma queda. Rascunho e anúncio em análise (denunciado) só existem para o dono', parameters: [caminho('id', 'Id')], responses: { 200: ok('Anúncio', ref('Anuncio')), 404: E404 } },
      put: { tags: ['Anúncios'], summary: 'Editar (só o dono; também aceita os campos de localização)', security: login, parameters: [caminho('id', 'Id')], requestBody: corpo({ type: 'object', description: 'manda só o que mudou', properties: camposDoAnuncio }, { preco: 790, forma_entrega: 'retirada' }), responses: { 200: ok('Anúncio', ref('Anuncio')), 400: E400, 401: E401, 403: E403, 404: E404 } },
      delete: { tags: ['Anúncios'], summary: 'Excluir (só o dono); some das buscas na hora', security: login, parameters: [caminho('id', 'Id')], responses: { 204: { description: 'Excluído' }, 403: E403 } },
    },
    '/api/anuncios/{id}/status': {
      patch: { tags: ['Anúncios'], summary: 'Mudar o status (só o dono): ativo (disponível), reservado (continua na busca) ou vendido (sai da busca)', security: login, parameters: [caminho('id', 'Id')], requestBody: corpo({ type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['ativo', 'reservado', 'vendido'] }, declaracao_posse: { type: 'boolean', description: 'obrigatória só para publicar um rascunho' } } }, { status: 'reservado' }), responses: { 200: ok('Anúncio', ref('Anuncio')), 400: E400, 401: E401, 403: E403, 404: E404, 409: erro('Em análise, esperando a foto de verificação ou rascunho ainda não publicado', { erro: 'Publique o rascunho antes de marcar como reservado.', codigo: 'CONFLITO', status: 409 }) } },
    },
    '/api/procuras': {
      get: { tags: ['Procura-se'], summary: 'Pedidos de quem está procurando algo (os mais novos primeiro), sem telefone e e-mail', parameters: [query('cidade_id', { type: 'integer' }, 'Só os pedidos dessa cidade')], responses: { 200: ok('Pedidos', objeto({ itens: com(lista(ref('Procura')), 'no máximo 60') })) } },
      post: { tags: ['Procura-se'], summary: 'Publicar um pedido. Quando um anúncio compatível for publicado na mesma cidade, quem pediu e quem anunciou são avisados no sininho', security: login, requestBody: corpo({ type: 'object', required: ['titulo', 'bairro_id'], properties: { titulo: { type: 'string', minLength: 3, maxLength: 80 }, bairro_id: { type: 'integer' }, categoria_id: { type: 'integer', nullable: true }, preco_max: { type: 'number', nullable: true } } }), responses: { 201: ok('Pedido', ref('Procura')), 400: E400, 401: E401, 409: erro('Limite de 10 pedidos por pessoa') } },
    },
    '/api/procuras/{id}': {
      delete: { tags: ['Procura-se'], summary: 'Excluir o pedido (só quem publicou)', security: login, parameters: [caminho('id', 'Id do pedido')], responses: { 204: { description: 'Excluído' }, 403: E403, 404: E404 } },
    },
    '/api/comparacao/busca': {
      get: { tags: ['Comparador e lista de compras'], summary: 'Compara os anúncios parecidos da busca (mesmos filtros e mesmo raio): menor preço, média e maior, a nota de 0 a 10 de cada um (preço 35%, estado 20%, características 20%, fotos e informações 15%, distância 10%) com o motivo, e os que ficaram fora da conta. Sem termo de busca ou com menos de 2 parecidos, anuncios vem vazio', parameters: [query('cidade_id', { type: 'integer' }, 'Referência de local (ou bairro_id, ou latitude e longitude)'), query('bairro_id', { type: 'integer' }, ''), query('latitude', { type: 'number' }, ''), query('longitude', { type: 'number' }, ''), query('raio_km', { type: 'number' }, 'Padrão: o das preferências, ou 5 km'), ...filtrosDaBusca, soDaCidade], responses: { 200: ok('Comparação', ref('Comparacao')), 400: E400, 404: E404 } },
    },
    '/api/comparacao/sugestao-de-preco': {
      get: {
        tags: ['Comparador e lista de compras'],
        summary: 'Sugestão de preço ao anunciar: a IA entende o produto pelo título, junta os parecidos perto (no mínimo 30 km) e sugere a faixa do meio dos preços (1º ao 3º quartil) e o preço do meio. Com o mesmo estado quando há pelo menos 3; sem o produto reconhecido ou com menos de 3 parecidos, sugestao vem null. Os anúncios da própria pessoa não entram',
        parameters: [
          query('titulo', { type: 'string', example: 'Bicicleta aro 29 Caloi' }, 'Título do anúncio (3 a 80 letras)', true),
          query('condicao', { type: 'string', enum: ['novo', 'seminovo', 'usado'] }, 'Estado do produto'),
          query('anuncio_id', { type: 'integer' }, 'Editando um anúncio: ele mesmo fica de fora'),
          query('cidade_id', { type: 'integer' }, 'Onde o produto está'), query('bairro_id', { type: 'integer' }, ''),
          query('latitude', { type: 'number' }, ''), query('longitude', { type: 'number' }, ''),
        ],
        responses: {
          200: ok('Sugestão', { type: 'object', properties: { tipo: com(nulo(objeto({ nome: texto, plural: texto, genero: { type: 'string', enum: ['a', 'o'] } })), 'o produto reconhecido'), total: { type: 'integer' }, mesmo_estado: { type: 'boolean' }, sugestao: { type: 'object', nullable: true, properties: { de: { type: 'number' }, ate: { type: 'number' }, preco: { type: 'number' }, media: { type: 'number' } } } } }),
          400: E400, 429: E429,
        },
      },
    },
    '/api/anuncios/{id}/denuncia': {
      get: { tags: ['Anúncios'], summary: 'A denúncia que eu fiz neste anúncio (ou null)', security: login, parameters: [caminho('id', 'Id do anúncio')], responses: { 200: ok('Denúncia', objeto({ denuncia: refOuNulo('DenunciaDeAnuncio') })), 400: E400, 401: E401 } },
      post: {
        tags: ['Anúncios'],
        summary: 'Denunciar o anúncio (os três pontinhos da página): motivo falsificado (produto falso), roubado, enganoso, foto_de_outro, golpe, suspeito, proibido ou outro (com descricao); improprio e falso, de antes, continuam aceitos. Cada pessoa denuncia uma vez; com 3 pessoas diferentes, o anúncio sai da busca (em_analise) até a equipe revisar com npm run denuncias, e o vendedor é avisado sem saber quem denunciou',
        security: login,
        parameters: [caminho('id', 'Id do anúncio')],
        requestBody: corpo({ type: 'object', required: ['motivo'], properties: { motivo: { type: 'string', enum: ['falsificado', 'roubado', 'enganoso', 'foto_de_outro', 'golpe', 'suspeito', 'proibido', 'outro', 'improprio', 'falso'] }, descricao: { type: 'string', maxLength: 500 } } }, { motivo: 'golpe', descricao: 'Pediu pagamento adiantado por Pix.' }),
        responses: { 201: ok('Denúncia registrada', objeto({ denuncia: ref('DenunciaDeAnuncio') })), 400: E400, 401: E401, 404: E404, 409: erro('Já denunciou este anúncio', { erro: 'Você já denunciou este anúncio. A equipe do DesapegaUai vai analisar.', codigo: 'CONFLITO', status: 409 }), 429: E429 },
      },
    },
    '/api/anuncios/{id}/verificacao': {
      get: { tags: ['Anúncios'], summary: 'Verificação de posse do meu anúncio (só a dona): o código (ex.: DU-4827), os motivos em linguagem simples e até quando vale. O código vencido (7 dias) é trocado por um novo. Anúncio que não espera verificação: { verificacao: null }', security: login, parameters: [caminho('id', 'Id do anúncio')], responses: { 200: ok('Verificação', { type: 'object', properties: { verificacao: refOuNulo('Verificacao') }, example: { verificacao: { id: 7, codigo: 'DU-4827', sinais: ['foto_repetida'], motivos: ['uma das fotos é igual à de um anúncio de outra pessoa'], criada_em: '2026-11-29T22:00:00.000Z', expira_em: '2026-12-06T22:00:00.000Z', vencida: false } } }), 401: E401, 403: E403, 404: E404 } },
      post: { tags: ['Anúncios'], summary: 'Enviar a foto do produto ao lado de um papel com o código (multipart: foto, JPG, PNG ou WebP de até 10 MB). Tem que ser uma foto nova (não uma que já está em anúncio); passa pela moderação; fica guardada como evidência, só para a equipe, e o anúncio vai ao ar', security: login, parameters: [caminho('id', 'Id do anúncio')], requestBody: formulario({ foto: arquivo('o produto ao lado do papel com o código: JPG, PNG ou WebP de até 10 MB') }, ['foto']), responses: { 200: ok('Anúncio no ar', ref('Anuncio')), 400: E400, 401: E401, 403: E403, 404: E404, 409: erro('Não espera verificação ou o código venceu') } },
    },
    '/api/usuarios/{id}/denuncia': {
      get: { tags: ['Perfil e login'], summary: 'A denúncia que eu fiz neste perfil pelo perfil público (ou null)', security: login, parameters: [caminho('id', 'Id do perfil')], responses: { 200: ok('Denúncia', objeto({ denuncia: refOuNulo('Denuncia') })), 401: E401 } },
      post: { tags: ['Perfil e login'], summary: 'Denunciar um perfil sem precisar de conversa: perfil_falso, foto_de_outro, golpe, suspeito, ofensa, spam, proibido, falsificado, roubado, enganoso ou outro (com descricao). A pessoa não é avisada; com 3 pessoas diferentes a conta fica bloqueada até a equipe revisar', security: login, parameters: [caminho('id', 'Id do perfil')], requestBody: denunciaDePessoa({ motivo: 'perfil_falso', descricao: 'Está usando o nome e a foto de outra pessoa.' }), responses: { 201: ok('Denúncia registrada', objeto({ denuncia: ref('Denuncia') })), 400: E400, 401: E401, 404: E404, 409: erro('Já denunciou este perfil') } },
    },
    '/api/comparacao': {
      get: { tags: ['Comparador e lista de compras'], summary: 'Compara de 2 a 4 anúncios escolhidos, na ordem pedida. Vendido ou excluído sai da conta (vem em fora)', parameters: [query('ids', { type: 'string', example: '3,7,9' }, 'Ids separados por vírgula'), query('cidade_id', { type: 'integer' }, 'Referência da distância (ou bairro_id, ou latitude e longitude)'), query('bairro_id', { type: 'integer' }, ''), query('latitude', { type: 'number' }, ''), query('longitude', { type: 'number' }, '')], responses: { 200: ok('Comparação', ref('Comparacao')), 400: E400, 404: E404 } },
    },
    '/api/lista-compras': {
      get: { tags: ['Comparador e lista de compras'], summary: 'A minha lista de compras, com o que a IA entendeu de cada item e até 3 anúncios que combinam (melhor custo-benefício primeiro). Os meus próprios anúncios não entram', security: login, parameters: [query('cidade_id', { type: 'integer' }, 'Referência de local (ou bairro_id, ou latitude e longitude; sem nada, a guardada)'), query('bairro_id', { type: 'integer' }, ''), query('latitude', { type: 'number' }, ''), query('longitude', { type: 'number' }, ''), query('raio_km', { type: 'number' }, 'Padrão: o das preferências')], responses: { 200: ok('Lista', objeto({ itens: lista(ref('ItemDaListaComAnuncios')), total_estimado: com(numero, 'a soma do melhor anúncio de cada item') })), 401: E401 } },
      post: { tags: ['Comparador e lista de compras'], summary: 'Colocar um item na lista, do jeito que a pessoa escreve ("celular usado até R$ 800"). Até 30 itens; ninguém mais vê a lista', security: login, requestBody: corpo({ type: 'object', required: ['texto'], properties: { texto: { type: 'string', minLength: 2, maxLength: 80 }, cidade_id: { type: 'integer', nullable: true } } }), responses: { 201: ok('Item', ref('ItemDaLista')), 400: E400, 401: E401, 409: erro('Lista cheia (30 itens) ou item repetido') } },
    },
    '/api/lista-compras/{id}': {
      patch: { tags: ['Comparador e lista de compras'], summary: 'Marcar o item como comprado (ou desmarcar)', security: login, parameters: [caminho('id', 'Id do item')], requestBody: corpo({ type: 'object', required: ['comprado'], properties: { comprado: { type: 'boolean' } } }), responses: { 200: ok('Item', ref('ItemDaLista')), 400: E400, 401: E401, 404: E404 } },
      delete: { tags: ['Comparador e lista de compras'], summary: 'Tirar o item da lista', security: login, parameters: [caminho('id', 'Id do item')], responses: { 204: { description: 'Tirado' }, 401: E401, 404: E404 } },
    },
    '/api/conversas/{id}/fixar': {
      put: { tags: ['Conversas'], summary: 'Fixar a conversa no topo da minha lista (como no WhatsApp; até 3, só eu vejo). Já fixada: continua', security: login, parameters: [caminho('id', 'Id da conversa')], responses: { 200: ok('Fixada', { type: 'object', properties: { conversa_id: { type: 'integer' }, fixada: { type: 'boolean' } } }), 401: E401, 403: E403, 404: E404, 409: erro('Já tem 3 conversas fixadas', { erro: 'Você só pode fixar até 3 conversas. Desafixe uma para fixar esta.', codigo: 'LIMITE_DE_FIXADAS', status: 409 }), 429: E429 } },
      delete: { tags: ['Conversas'], summary: 'Desafixar a conversa', security: login, parameters: [caminho('id', 'Id da conversa')], responses: { 200: ok('Desafixada', objeto({ conversa_id: inteiro, fixada: logico })), 401: E401, 403: E403, 404: E404, 429: E429 } },
    },
    '/api/conversas/{id}/mensagens-fixadas': {
      get: { tags: ['Conversas'], summary: 'Mensagens fixadas no topo da conversa (as duas pessoas veem; até 3, da mais antiga para a mais nova). A que venceu o prazo não vem', security: login, parameters: [caminho('id', 'Id da conversa')], responses: { 200: ok('Fixadas', objeto({ fixadas: mensagensFixadas })), 401: E401, 403: E403, 404: E404 } },
    },
    '/api/conversas/{id}/mensagens/{mensagemId}/fixar': {
      put: {
        tags: ['Conversas'],
        summary: 'Fixar a mensagem no topo da conversa (como no WhatsApp) por 24 horas, 7 dias (padrão) ou 30 dias. Já fixada: renova o prazo. Com 3 fixadas, só entra com substituir: true (a mais antiga sai)',
        security: login,
        parameters: [caminho('id', 'Id da conversa'), caminho('mensagemId', 'Id da mensagem')],
        requestBody: corpo({ type: 'object', properties: { duracao: { type: 'string', enum: ['24h', '7d', '30d'] }, substituir: { type: 'boolean' } } }, { duracao: '7d' }),
        responses: { 200: ok('As fixadas depois da mudança', objeto({ substituida: com(nulo(inteiro), 'id da mensagem que saiu para esta entrar'), fixadas: mensagensFixadas })), 400: E400, 401: E401, 403: E403, 404: E404, 409: erro('Mensagem apagada ou já há 3 fixadas', { erro: 'Já há 3 mensagens fixadas nesta conversa. Para fixar esta, a mais antiga deixa de ficar fixada.', codigo: 'LIMITE_DE_FIXADAS', status: 409 }), 429: E429 },
      },
      delete: { tags: ['Conversas'], summary: 'Desafixar a mensagem (qualquer uma das duas pessoas)', security: login, parameters: [caminho('id', 'Id da conversa'), caminho('mensagemId', 'Id da mensagem')], responses: { 200: ok('As fixadas depois da mudança', objeto({ fixadas: mensagensFixadas })), 401: E401, 403: E403, 404: E404, 429: E429 } },
    },
    '/api/conversas/{id}/programadas': {
      get: { tags: ['Conversas'], summary: 'As minhas mensagens programadas nesta conversa (a outra pessoa não vê)', security: login, parameters: [caminho('id', 'Id da conversa')], responses: { 200: ok('Programadas', objeto({ programadas: lista(ref('Programada')) })), 403: E403, 404: E404 } },
      post: { tags: ['Conversas'], summary: 'Programar uma mensagem (como no WhatsApp): sai sozinha no horário escolhido, mesmo com o site fechado. Horário no futuro, até 30 dias; até 20 por conversa', security: login, parameters: [caminho('id', 'Id da conversa')], requestBody: corpo({ type: 'object', required: ['texto', 'enviar_em'], properties: { texto: { type: 'string', minLength: 1, maxLength: 1000 }, enviar_em: { type: 'string', format: 'date-time' } } }), responses: { 201: ok('Programada', objeto({ programada: ref('Programada') })), 400: E400, 403: E403, 404: E404, 409: erro('Limite de 20 programadas na conversa') } },
    },
    '/api/conversas/{id}/programadas/{programadaId}/enviar': {
      post: { tags: ['Conversas'], summary: 'Enviar agora a mensagem programada (só quem programou)', security: login, parameters: [caminho('id', 'Id da conversa'), caminho('programadaId', 'Id da mensagem programada')], responses: { 201: ok('Mensagem', mensagemEnviada), 403: E403, 404: E404 } },
    },
    '/api/conversas/{id}/programadas/{programadaId}': {
      delete: { tags: ['Conversas'], summary: 'Apagar a mensagem programada antes de sair (só quem programou)', security: login, parameters: [caminho('id', 'Id da conversa'), caminho('programadaId', 'Id da mensagem programada')], responses: { 204: { description: 'Apagada' }, 403: E403, 404: E404 } },
    },
    '/api/conversas/{id}/comparecimento': {
      get: { tags: ['Conversas'], summary: 'A minha resposta sobre o combinado desta conversa (ou null)', security: login, parameters: [caminho('id', 'Id da conversa')], responses: { 200: ok('Resposta', objeto({ comparecimento: refOuNulo('Comparecimento') })), 403: E403, 404: E404 } },
      post: { tags: ['Conversas'], summary: 'Compromisso nas entregas: depois da venda, quem negociou (os dois mandaram mensagem na conversa) diz se a outra pessoa compareceu ao combinado (uma vez por conversa)', security: login, parameters: [caminho('id', 'Id da conversa')], requestBody: corpo({ type: 'object', required: ['compareceu'], properties: { compareceu: { type: 'boolean' } } }), responses: { 201: ok('Resposta', objeto({ comparecimento: ref('Comparecimento') })), 400: E400, 403: E403, 409: erro('Anúncio ainda não vendido, as duas pessoas ainda não conversaram pelo chat ou a resposta já foi enviada') } },
    },
    '/api/notificacoes': { get: { tags: ['Notificações'], summary: 'Avisos do sininho', security: login, parameters: paginacao(20), responses: { 200: ok('Avisos', objeto({ nao_lidas: inteiro, itens: lista(ref('Notificacao')), pagina: inteiro, por_pagina: inteiro, total: inteiro, total_paginas: inteiro })), 401: E401 } } },
    '/api/notificacoes/lidas': { patch: { tags: ['Notificações'], summary: 'Marcar como lidas (todas ou { ids })', security: login, requestBody: corpoOpcional({ type: 'object', properties: { ids: { type: 'array', maxItems: 100, items: { type: 'integer' }, description: 'sem ids, marca todas' } } }, { ids: [12, 15] }), responses: { 200: ok('Não lidas restantes', { type: 'object', properties: { nao_lidas: { type: 'integer' } } }), 400: E400, 401: E401 } } },
    '/api/notificacoes/preferencias': {
      get: { tags: ['Notificações'], summary: 'Preferências de aviso e situação do push', security: login, responses: { 200: ok('Preferências', ref('PreferenciasDeAviso')) } },
      put: {
        tags: ['Notificações'], summary: 'Ligar ou desligar os avisos de anúncio novo e de mensagem e escolher de onde vêm; manda só o que mudou', security: login,
        requestBody: corpo({
          type: 'object',
          properties: {
            anuncios: { type: 'boolean' }, mensagens: { type: 'boolean' },
            raio_km: { type: 'integer', minimum: 1, maximum: 300, nullable: true, description: 'null avisa de qualquer distância' },
            cidade_id: { type: 'integer', nullable: true, description: 'só os anúncios dessa cidade; null volta para a distância' },
            bairro_id: { type: 'integer', nullable: true, description: 'só os desse bairro; precisa da cidade' },
          },
        }, { anuncios: true, cidade_id: 1 }),
        responses: { 200: ok('Preferências', ref('PreferenciasDeAviso')), 400: E400, 401: E401 },
      },
    },
    '/api/notificacoes/push': {
      post: { tags: ['Notificações'], summary: 'Inscrever este aparelho no push (PushSubscription do navegador; o endpoint tem de ser de um serviço de notificações de navegador: Chrome, Firefox, Edge ou Safari; no máximo 10 aparelhos por conta, o mais antigo sai)', security: login, requestBody: corpo({ type: 'object', required: ['endpoint', 'keys'], properties: { endpoint: { type: 'string', maxLength: 1000, description: 'https, de um serviço de notificações de navegador' }, keys: { type: 'object', required: ['p256dh', 'auth'], properties: { p256dh: { type: 'string' }, auth: { type: 'string' } } } } }), responses: { 201: ok('Inscrito', objeto({ inscrito: logico })), 400: erro('Inscrição inválida ou endpoint que não é de um serviço de notificações de navegador'), 503: erro('Push não configurado no servidor') } },
      delete: { tags: ['Notificações'], summary: 'Desinscrever este aparelho', security: login, requestBody: corpo({ type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' } } }), responses: { 204: { description: 'Removido' }, 400: E400, 401: E401 } },
    },
    '/api/notificacoes/push/chave': { get: { tags: ['Notificações'], summary: 'Chave pública VAPID', responses: { 200: ok('Chave', objeto({ chave_publica: com(nulo(texto), 'null quando o push não está configurado no servidor') })) } } },
    '/api/usuarios/{id}': { get: { tags: ['Perfil e login'], summary: 'Perfil público de um usuário (sem telefone e e-mail) com o selo vinculo_academico, a taxa de compromisso nas entregas e os anúncios ativos e reservados dele', parameters: [caminho('id', 'Id do usuário')], responses: { 200: ok('Perfil público', objeto({ usuario: ref('PerfilPublico'), anuncios: com(lista(ref('CardDoAnuncio')), 'ativos e reservados, até 60') })), 404: erro('Usuário não encontrado') } } },
    '/api/conversas': {
      get: { tags: ['Conversas'], summary: 'Minhas conversas (com online agora e último acesso do outro)', security: login, parameters: [query('filtro', { type: 'string', enum: ['todas', 'nao_lidas', 'vendendo', 'comprando'] }, 'Padrão: todas')], responses: { 200: ok('Conversas', objeto({
          itens: com(lista(objeto({
            id: inteiro, anuncio: objeto({ ...anuncioDaConversa, foto_capa: refOuNulo('Foto') }), outro_usuario: outroUsuario,
            ultima_mensagem: nulo(objeto({ id: inteiro, texto, tem_foto: logico, tem_video: logico, audio_segundos: com(nulo(inteiro), 'null quando não é áudio'), apagada: logico, remetente_id: inteiro, enviada_em: data, minha: logico })),
            nao_lidas: inteiro, papel: { type: 'string', enum: ['vendendo', 'comprando'] }, atualizada_em: data, fixada: logico, fixada_em: nulo(data),
          })), 'as fixadas primeiro'),
          nao_lidas: com(inteiro, 'quantas conversas têm mensagem não lida'), total: com(inteiro, 'conversas sem o filtro'),
        })), 400: E400, 401: E401 } },
      post: {
        tags: ['Conversas'], summary: 'Abrir conversa em um anúncio (201 na primeira vez, 200 se a conversa já existia)', security: login,
        requestBody: corpo({ type: 'object', required: ['anuncio_id'], properties: { anuncio_id: { type: 'integer' } } }, { anuncio_id: 1 }),
        responses: {
          201: ok('Conversa criada', conversaAberta), 200: ok('A conversa já existia', conversaAberta),
          400: erro('Anúncio da própria pessoa ou id inválido', { erro: 'Você não pode abrir conversa no próprio anúncio.', codigo: 'DADOS_INVALIDOS', status: 400 }),
          401: E401, 404: E404,
          409: erro('Anúncio já vendido', { erro: 'Este anúncio já foi vendido.', codigo: 'CONFLITO', status: 409 }),
        },
      },
    },
    '/api/conversas/{id}/mensagens': { get: { tags: ['Conversas'], summary: 'Mensagens (marca as recebidas como lidas)', security: login, parameters: [caminho('id', 'Id')], responses: { 200: ok('Mensagens', objeto({ conversa_id: inteiro, anuncio: objeto(anuncioDaConversa), outro_usuario: outroUsuario, mensagens: com(lista(ref('MinhaMensagem')), 'da mais antiga para a mais nova') })) } }, post: { tags: ['Conversas'], summary: 'Enviar mensagem (também pelo Socket.IO: enviar_mensagem)', security: login, parameters: [caminho('id', 'Id')], requestBody: corpo({ type: 'object', required: ['texto'], properties: { texto: { type: 'string', minLength: 1, maxLength: 1000 } } }, { texto: 'Oi! Ainda está disponível?' }), responses: { 201: ok('Mensagem', mensagemEnviada), 400: E400, 401: E401, 403: FORA_DA_CONVERSA, 404: SEM_CONVERSA, 429: E429 } } },
    '/api/conversas/{id}/mensagens/{mensagemId}': { patch: { tags: ['Conversas'], summary: 'Editar a própria mensagem até 15 minutos depois de enviar ({ texto })', security: login, parameters: [caminho('id', 'Id da conversa'), caminho('mensagemId', 'Id da mensagem')], requestBody: corpo({ type: 'object', required: ['texto'], properties: { texto: { type: 'string', maxLength: 1000, description: 'na foto e no vídeo é a legenda e pode ficar vazio; áudio não se edita' } } }, { texto: 'Consigo buscar amanhã às 18h.' }), responses: { 200: ok('Mensagem editada (editada: true)', objeto({ mensagem: ref('MinhaMensagem') })), 403: erro('Mensagem de outra pessoa ou conversa de outras pessoas'), 404: erro('Mensagem não encontrada'), 409: erro('Passou dos 15 minutos ou a mensagem foi apagada') } }, delete: { tags: ['Conversas'], summary: 'Apagar mensagem: para=mim (some só para você, qualquer mensagem) ou para=todos (a sua, até 2 dias depois; texto e foto saem)', security: login, parameters: [caminho('id', 'Id da conversa'), caminho('mensagemId', 'Id da mensagem'), { in: 'query', name: 'para', schema: { type: 'string', enum: ['mim', 'todos'] }, description: 'Padrão: mim' }], responses: { 200: ok('Apagada para todos (apagada: true)', objeto({ mensagem: ref('MinhaMensagem') })), 204: { description: 'Apagada só para você' }, 403: erro('Mensagem de outra pessoa (para todos) ou conversa de outras pessoas'), 404: erro('Mensagem não encontrada'), 409: erro('Passou dos 2 dias para apagar para todos') } } },
    '/api/conversas/{id}/fotos': { post: { tags: ['Conversas'], summary: 'Enviar fotos na conversa (multipart: fotos = até 5 imagens JPG, PNG ou WebP; texto = legenda opcional)', security: login, parameters: [caminho('id', 'Id')], requestBody: formulario({ fotos: arquivos(5, 'JPG, PNG ou WebP de até 8 MB cada'), texto: { type: 'string', maxLength: 1000, description: 'legenda (opcional), vai na última foto' } }, ['fotos']), responses: { 201: ok('Mensagens criadas, uma por foto', objeto({ mensagens: lista(ref('MensagemEnviada')) })), 400: erro('Sem foto, arquivo inválido ou mais de 5 fotos'), 403: erro('Não participa da conversa') } } },
    '/api/conversas/{id}/videos': { post: { tags: ['Conversas'], summary: 'Enviar um vídeo na conversa (multipart: video = MP4, MOV ou WebM de até 25 MB; texto = legenda opcional). O vídeo é guardado sem os dados do aparelho (lugar, data, marca e modelo)', security: login, parameters: [caminho('id', 'Id')], requestBody: formulario({ video: arquivo('MP4, MOV ou WebM de até 25 MB'), texto: { type: 'string', maxLength: 1000, description: 'legenda (opcional)' } }, ['video']), responses: { 201: ok('Mensagem criada com o vídeo', mensagemEnviada), 400: erro('Sem vídeo, arquivo inválido ou maior que 25 MB'), 403: erro('Não participa da conversa') } } },
    '/api/conversas/{id}/videos/{arquivo}': { get: { tags: ['Conversas'], summary: 'Assistir um vídeo da conversa (só quem participa; aceita Range para avançar sem baixar tudo)', security: login, parameters: [caminho('id', 'Id'), { in: 'path', name: 'arquivo', required: true, schema: { type: 'string' }, description: 'Nome do arquivo, ex.: <video>.mp4' }], responses: { 200: { description: 'Vídeo' }, 206: { description: 'Pedaço do vídeo' }, 403: erro('Não participa da conversa'), 404: erro('Vídeo não encontrado') } } },
    '/api/conversas/{id}/audios': { post: { tags: ['Conversas'], summary: 'Enviar um áudio gravado na conversa (multipart: audio = WebM, OGG ou MP4 de até 5 MB e 2 minutos). O servidor converte para M4A, mede a duração e devolve as ondas: um caractere por barrinha, de "0" (silêncio) a "v" (fala alta)', security: login, parameters: [caminho('id', 'Id')], requestBody: formulario({ audio: arquivo('WebM, OGG ou MP4 de até 5 MB, de meio segundo a 2 minutos') }, ['audio']), responses: { 201: ok('Mensagem criada com o áudio: audio = { url, segundos, ondas }', mensagemEnviada), 400: erro('Sem áudio, arquivo que não é áudio, mais curto que meio segundo, mais longo que 2 minutos ou maior que 5 MB'), 403: erro('Não participa da conversa') } } },
    '/api/conversas/{id}/audios/{arquivo}': { get: { tags: ['Conversas'], summary: 'Ouvir um áudio da conversa (só quem participa; aceita Range para avançar sem baixar tudo)', security: login, parameters: [caminho('id', 'Id'), { in: 'path', name: 'arquivo', required: true, schema: { type: 'string' }, description: 'Nome do arquivo, ex.: <audio>.m4a' }], responses: { 200: { description: 'Áudio M4A' }, 206: { description: 'Pedaço do áudio' }, 403: erro('Não participa da conversa'), 404: erro('Áudio não encontrado') } } },
    '/api/conversas/{id}/fotos/{arquivo}': { get: { tags: ['Conversas'], summary: 'Abrir uma foto da conversa (só quem participa)', security: login, parameters: [caminho('id', 'Id'), { in: 'path', name: 'arquivo', required: true, schema: { type: 'string' }, description: 'Nome do arquivo, ex.: <foto>-480.webp' }], responses: { 200: { description: 'Imagem WebP' }, 403: erro('Não participa da conversa'), 404: erro('Foto não encontrada') } } },
    '/api/conversas/{id}/denuncia': { get: { tags: ['Conversas'], summary: 'A denúncia que eu fiz nesta conversa (ou null)', security: login, parameters: [caminho('id', 'Id')], responses: { 200: ok('Denúncia', objeto({ denuncia: refOuNulo('Denuncia') })) } }, post: { tags: ['Conversas'], summary: 'Denunciar a outra pessoa da conversa (uma vez por conversa). A pessoa não é avisada; com 3 pessoas diferentes a conta fica bloqueada até a equipe revisar', security: login, parameters: [caminho('id', 'Id')], requestBody: denunciaDePessoa({ motivo: 'golpe', descricao: 'Pediu pagamento adiantado por Pix.' }), responses: { 201: ok('Denúncia', objeto({ denuncia: ref('Denuncia') })), 400: E400, 401: E401, 403: FORA_DA_CONVERSA, 404: SEM_CONVERSA, 409: erro('Já denunciou esta conversa', { erro: 'Você já denunciou esta conversa. A denúncia está em análise.', codigo: 'CONFLITO', status: 409 }) } } },
    '/api/avaliacoes/conversas/{id}': { post: { tags: ['Avaliações'], summary: 'Avaliar o vendedor (comprador, após a venda e depois de conversarem)', security: login, parameters: [caminho('id', 'Id da conversa')], requestBody: corpo({ type: 'object', required: ['nota'], properties: { nota: { type: 'integer', minimum: 1, maximum: 5 }, qualidades: { type: 'array', items: { type: 'string', enum: ['respondeu_rapido', 'como_anunciado', 'pontual', 'educado', 'negociacao_facil'] }, description: 'pontos fortes (opcional)' }, comentario: { type: 'string', maxLength: 300, nullable: true } } }, { nota: 5, qualidades: ['pontual', 'educado'], comentario: 'Entrega combinada e produto conferido.' }), responses: { 201: ok('Avaliação', objeto({ avaliacao: ref('Avaliacao') })), 400: E400, 401: E401, 403: erro('Só quem comprou avalia', { erro: 'Somente quem comprou pode avaliar esta negociação.', codigo: 'SEM_PERMISSAO', status: 403 }), 404: SEM_CONVERSA, 409: erro('Antes da venda, sem conversa ou repetida', { erro: 'Você já enviou uma avaliação para esta negociação.', codigo: 'CONFLITO', status: 409 }) } } },
    '/api/avaliacoes/usuarios/{id}': { get: { tags: ['Avaliações'], summary: 'Avaliações recebidas por um usuário', parameters: [caminho('id', 'Id')], responses: { 200: ok('Avaliações', objeto({ avaliacoes: lista(ref('Avaliacao')) })) } } },
    '/api/favoritos': { get: { tags: ['Favoritos'], summary: 'Meus favoritos', security: login, parameters: [query('categoria_id', { type: 'integer' }, 'Categoria'), query('ordenar', { type: 'string', enum: ['recentes', 'menor_preco', 'maior_preco'] }, 'Padrão: recentes'), ...paginacao(12)], responses: { 200: ok('Favoritos', pagina(ref('CardDoAnuncio'))), 400: E400, 401: E401 } } },
    '/api/perfil': {
      get: { tags: ['Perfil e login'], summary: 'Meu perfil (com membro desde e último acesso)', security: login, responses: { 200: ok('Perfil', ref('MeuPerfil')) } },
      put: {
        tags: ['Perfil e login'], summary: 'Editar nome (2 a 120 letras), telefone (com DDD, 10 ou 11 dígitos) e bio (até 300 letras); manda só o que mudou. Trocar o telefone pede a confirmação com o Google se faz mais de 10 minutos (403 CONFIRMACAO_NECESSARIA)', security: login,
        requestBody: corpo({ type: 'object', properties: { nome: { type: 'string' }, telefone: { type: 'string' }, bio: { type: 'string' } } }, { nome: 'Larissa Andrade', telefone: '31999999999', bio: 'Estudante da UFV.' }),
        responses: { 200: ok('Perfil atualizado', ref('MeuPerfil')), 400: E400, 401: E401, 403: E403 },
      },
      delete: { tags: ['Perfil e login'], summary: 'Excluir a minha conta: saem a conta, os anúncios, as conversas, as avaliações e todas as fotos (do banco e do disco). Além do EXCLUIR, pede a confirmação com o Google se faz mais de 10 minutos (403 CONFIRMACAO_NECESSARIA)', security: login, requestBody: corpo({ type: 'object', required: ['confirmar'], properties: { confirmar: { type: 'string', enum: ['EXCLUIR'] } } }), responses: { 204: { description: 'Conta excluída' }, 400: E400, 401: E401, 403: E403 } },
    },
    '/api/saude': {
      get: {
        tags: ['Sistema'], summary: 'A API e o banco estão no ar?',
        responses: { 200: ok('Tudo certo', { type: 'object', properties: { api: texto, banco: texto }, example: { api: 'ok', banco: 'ok' } }), 503: ok('Banco fora do ar', { type: 'object', properties: { api: texto, banco: texto, motivo: com(texto, 'código do erro do banco; não vem no site publicado') }, example: { api: 'ok', banco: 'sem conexão' } }) },
      },
    },
    '/api/categorias': { get: { tags: ['Anúncios'], summary: 'As 8 categorias, cada uma com as subcategorias', responses: { 200: ok('Categorias', lista(objeto({ id: inteiro, nome: texto, slug: texto, rotulo_filtro: com(texto, 'Tipo, Tamanho, Gênero ou Plataforma'), subcategorias: lista(ref('Local')) }))) } } },
    '/api/meus-anuncios': { get: { tags: ['Anúncios'], summary: 'Meus anúncios em todos os status (disponível, reservado, rascunho e vendido), com visualizações e quantos favoritaram', security: login, responses: { 200: ok('Anúncios', lista(ref('MeuAnuncio'))), 401: E401 } } },
    '/api/anuncios/{id}/fotos': {
      post: {
        tags: ['Anúncios'], summary: 'Acrescentar fotos (só o dono; multipart: fotos = JPG, PNG ou WebP de até 8 MB; no máximo 8 por anúncio)', security: login, parameters: [caminho('id', 'Id do anúncio')],
        requestBody: formulario({ fotos: arquivos(8, 'JPG, PNG ou WebP de até 8 MB cada') }, ['fotos']),
        responses: { 200: ok('Anúncio com as fotos novas', ref('Anuncio')), 400: E400, 401: E401, 403: E403, 404: E404 },
      },
    },
    '/api/anuncios/{id}/fotos/{fotoId}': {
      delete: {
        tags: ['Anúncios'], summary: 'Tirar uma foto (só o dono; o anúncio fica com pelo menos 1). O arquivo sai do disco na hora', security: login, parameters: [caminho('id', 'Id do anúncio'), caminho('fotoId', 'Id da foto')],
        responses: { 200: ok('Anúncio sem a foto', ref('Anuncio')), 400: E400, 401: E401, 403: E403, 404: E404 },
      },
    },
    '/api/anuncios/{id}/fotos/{fotoId}/capa': {
      patch: {
        tags: ['Anúncios'], summary: 'Escolher a foto de capa (só o dono)', security: login, parameters: [caminho('id', 'Id do anúncio'), caminho('fotoId', 'Id da foto')],
        responses: { 200: ok('Anúncio com a capa nova', ref('Anuncio')), 401: E401, 403: E403, 404: E404 },
      },
    },
    '/api/favoritos/{anuncioId}': {
      post: { tags: ['Favoritos'], summary: 'Favoritar um anúncio (201 na primeira vez, 200 se já era favorito)', security: login, parameters: [caminho('anuncioId', 'Id do anúncio')], responses: { 201: ok('Favoritado', objeto({ mensagem: texto })), 200: ok('Já era favorito', objeto({ mensagem: texto })), 401: E401, 404: E404 } },
      delete: { tags: ['Favoritos'], summary: 'Tirar dos favoritos', security: login, parameters: [caminho('anuncioId', 'Id do anúncio')], responses: { 204: { description: 'Removido' }, 401: E401 } },
    },
    '/api/conversas/nao-lidas': { get: { tags: ['Conversas'], summary: 'Quantas conversas têm mensagem nova (o número no ícone de mensagens)', security: login, responses: { 200: ok('Total', { type: 'object', properties: { total: inteiro }, example: { total: 2 } }), 401: E401 } } },
    '/api/conversas/{id}': { delete: { tags: ['Conversas'], summary: 'Excluir a conversa da minha lista (a outra pessoa continua com a dela; quando as duas excluem, as fotos e os vídeos saem do disco)', security: login, parameters: [caminho('id', 'Id da conversa')], responses: { 204: { description: 'Excluída' }, 401: E401, 403: E403, 404: E404 } } },
    '/api/avaliacoes/minhas': { get: { tags: ['Avaliações'], summary: 'As avaliações que eu recebi e as que eu fiz', security: login, responses: { 200: ok('Avaliações', objeto({ usuario_id: inteiro, recebidas: lista(ref('Avaliacao')), feitas: lista(ref('Avaliacao')) })), 401: E401 } } },
    '/api/perfil/foto': {
      put: { tags: ['Perfil e login'], summary: 'Trocar a foto de perfil (multipart: foto = JPG, PNG ou WebP de até 5 MB). A foto antiga sai do disco', security: login, requestBody: formulario({ foto: arquivo('JPG, PNG ou WebP de até 5 MB') }, ['foto']), responses: { 200: ok('Perfil com a foto nova', ref('MeuPerfil')), 400: E400, 401: E401 } },
      delete: { tags: ['Perfil e login'], summary: 'Tirar a foto de perfil (o arquivo sai do disco)', security: login, responses: { 200: ok('Perfil sem foto', ref('MeuPerfil')), 401: E401 } },
    },
    '/api/auth/sessao': { get: { tags: ['Perfil e login'], summary: 'Sessão atual (registra o acesso ao entrar)', responses: { 200: ok('Usuário ou null', objeto({ usuario: refOuNulo('UsuarioDaSessao') })) } } },
    '/api/auth/google': { post: { tags: ['Perfil e login'], summary: 'Login com Google (o servidor confere assinatura, validade, client id, emissor e e-mail verificado; abre a sessão deste aparelho; aparelho novo gera o aviso "Novo acesso"; conta bloqueada recebe 403 CONTA_BLOQUEADA com até quando)', requestBody: corpo({ type: 'object', properties: { credential: { type: 'string' } } }), responses: { 200: ok('Usuário', objeto({ usuario: ref('UsuarioDaSessao') })), 400: E400, 403: { description: 'CONTA_BLOQUEADA: comportamento suspeito, com a data em que o bloqueio acaba (token do Google inválido ou e-mail não verificado: 401)' } } } },
    '/api/auth/logout': { post: { tags: ['Perfil e login'], summary: 'Sair deste aparelho: a sessão fecha no servidor (o cookie e qualquer cópia dele param de valer) e o tempo real dele cai. Com { push_endpoint }, desinscreve o aparelho', requestBody: corpoOpcional({ type: 'object', properties: { push_endpoint: { type: 'string', description: 'o endpoint da inscrição deste aparelho' } } }), responses: { 204: { description: 'Saiu' } } } },
    '/api/auth/confirmar': {
      post: {
        tags: ['Perfil e login'], summary: 'Confirmar que é você (o Google de novo, com a mesma conta e uma credencial de agora). Libera por 10 minutos, nesta sessão, o que pede CONFIRMACAO_NECESSARIA: excluir a conta, trocar o telefone e encerrar aparelhos', security: login,
        requestBody: corpo({ type: 'object', required: ['credential'], properties: { credential: { type: 'string', description: 'O credential do botão do Google' } } }),
        responses: { 204: { description: 'Confirmado' }, 400: E400, 401: E401, 403: { description: 'A conta Google escolhida não é a deste perfil' } },
      },
    },
    '/api/auth/sessoes': {
      get: { tags: ['Perfil e login'], summary: 'Aparelhos conectados na minha conta (este primeiro, com "atual": true). Não mostra IP nem localização', security: login, responses: { 200: ok('Aparelhos', { type: 'object', properties: { sessoes: lista(objeto({ id: inteiro, aparelho: texto, criada_em: data, ultimo_uso: data, atual: com(logico, 'é este aparelho') })) }, example: { sessoes: [{ id: 12, aparelho: 'Chrome no Windows', criada_em: '2026-11-29T13:00:00.000Z', ultimo_uso: '2026-11-29T13:40:00.000Z', atual: true }] } }), 401: E401 } },
      delete: { tags: ['Perfil e login'], summary: 'Encerrar todos os outros aparelhos (este continua). Pede a confirmação com o Google se faz mais de 10 minutos (403 CONFIRMACAO_NECESSARIA)', security: login, responses: { 200: ok('Quantos foram encerrados', { type: 'object', properties: { encerradas: inteiro }, example: { encerradas: 2 } }), 401: E401, 403: E403 } },
    },
    '/api/auth/sessoes/{id}': {
      delete: { tags: ['Perfil e login'], summary: 'Encerrar um aparelho (o login dele para de valer e o tempo real cai na hora). Só os da minha conta: o de outra pessoa dá 404. Pede a confirmação com o Google se faz mais de 10 minutos', security: login, parameters: [caminho('id', 'Id da sessão (da lista de aparelhos)')], responses: { 204: { description: 'Encerrado' }, 400: E400, 401: E401, 403: E403, 404: E404 } },
    },
  },
}

// Moderação (IA própria, sem serviço pago): estas rotas recusam com 422 CONTEUDO_PROIBIDO o texto, a foto ou
// o vídeo com o que não pode na plataforma (armas de fogo, drogas, conteúdo sexual e ameaça no texto; nudez e
// pornografia na foto e no vídeo, mas biquíni pode). O "campos" diz o que revisar.
const CONTEUDO_PROIBIDO = {
  erro: 'Não é permitido anunciar ou negociar armas de fogo, munição, explosivos ou simulacros no DesapegaUai. Revise a descrição.',
  codigo: 'CONTEUDO_PROIBIDO',
  status: 422,
  campos: ['descricao'],
}
const COM_MODERACAO = [
  ['/api/anuncios', 'post'], ['/api/anuncios/{id}', 'put'], ['/api/anuncios/{id}/status', 'patch'], ['/api/anuncios/{id}/fotos', 'post'],
  ['/api/anuncios/{id}/verificacao', 'post'],
  ['/api/conversas/{id}/mensagens', 'post'], ['/api/conversas/{id}/mensagens/{mensagemId}', 'patch'], ['/api/conversas/{id}/fotos', 'post'],
  ['/api/conversas/{id}/videos', 'post'], ['/api/conversas/{id}/programadas', 'post'], ['/api/perfil', 'put'], ['/api/perfil/foto', 'put'],
  ['/api/procuras', 'post'], ['/api/lista-compras', 'post'], ['/api/avaliacoes/conversas/{id}', 'post'],
]
for (const [rota, metodo] of COM_MODERACAO) {
  const operacao = especificacao.paths[rota]?.[metodo]
  if (!operacao) throw new Error(`Documentação: ${metodo.toUpperCase()} ${rota} não existe`)
  const antes = operacao.responses[422]
  operacao.responses[422] = antes
    ? {
        description: `${antes.description}; ou conteúdo proibido pela moderação (o "campos" diz o que revisar)`,
        content: { 'application/json': { schema: ref('Erro'), examples: { antes: { value: antes.content['application/json'].example }, conteudo_proibido: { value: CONTEUDO_PROIBIDO } } } },
      }
    : erro('Conteúdo proibido pela moderação (o "campos" diz o que revisar)', CONTEUDO_PROIBIDO)
}
