// Moderação de texto do DesapegaUai: regras próprias, em português, sem serviço pago e sem mandar o
// texto para fora. Recusa o que não pode na plataforma:
//   armas   armas de fogo, munição, pólvora, explosivos e simulacros (airsoft e arma de pressão podem)
//   drogas  drogas ilícitas, anabolizantes e remédios controlados
//   sexual  pornografia e conteúdo sexual (biquíni, lingerie e "batom nude" podem)
//   ameaca  ameaça ou violência contra alguém
//   golpe   pagamento adiantado, sinal para reservar, o código que chegou no celular (anúncio e chat)
//   proibido  falsificado ou réplica de marca, roubado ou sem procedência, documento, cigarro eletrônico (anúncio)
//   links   nenhum no anúncio e no Procura-se; no chat, no perfil e na avaliação, só os perigosos são barrados
// Feita para não confundir: "pistola de cola quente", "revolver a terra", "bala de goma", "matar a
// saudade", "vou te pegar no ponto" e "baseado em fatos reais" passam. Aguenta as tentativas comuns de
// esconder a palavra: acento, maiúscula, letra repetida ("maconhaaa"), número no lugar de letra
// ("m4c0nh4") e letra separada ("m a c o n h a").
// O texto da pessoa nunca vai para o log: só a categoria e onde foi.
import { erroHttp } from '../utils/erroHttp.js'
import { registrar } from '../utils/log.js'

export const MENSAGENS = {
  armas: 'Não é permitido anunciar ou negociar armas de fogo, munição, explosivos ou simulacros no DesapegaUai.',
  drogas: 'Não é permitido anunciar ou negociar drogas, anabolizantes ou remédios controlados no DesapegaUai.',
  sexual: 'Conteúdo sexual ou pornográfico não é permitido no DesapegaUai.',
  ameaca: 'Ameaça ou violência contra alguém não é permitida no DesapegaUai. Se alguém ameaçou você, use Denunciar.',
  golpe: 'Pedir pagamento adiantado, sinal antes de ver o produto ou o código que chegou no celular é golpe e não é permitido no DesapegaUai. Pague só na hora da entrega, com o produto em mãos.',
  proibido: 'Esse produto não pode ser anunciado no DesapegaUai: falsificado ou réplica de marca, roubado ou sem procedência, documento ou cigarro eletrônico. Veja as regras para anunciar.',
}

// o que vale em cada lugar (na avaliação, por exemplo, a pessoa pode contar que o vendedor ofereceu algo proibido)
export const REGRAS_POR_LUGAR = {
  anuncio: ['armas', 'drogas', 'sexual', 'ameaca', 'golpe', 'proibido'],
  procura: ['armas', 'drogas', 'sexual', 'ameaca', 'proibido'],
  lista: ['armas', 'drogas', 'sexual'],
  chat: ['armas', 'drogas', 'sexual', 'ameaca', 'golpe'],
  perfil: ['armas', 'drogas', 'sexual', 'ameaca'],
  avaliacao: ['sexual', 'ameaca'],
}

// Links: no anúncio e no Procura-se não pode nenhum (todo o combinado acontece pelo chat, e link de fora é o
// caminho mais comum de golpe); no chat, no perfil e na avaliação só os perigosos são barrados.
const LUGARES_SEM_LINK = ['anuncio', 'procura']
const MENSAGEM_SEM_LINK = 'Não é permitido colocar links no anúncio. Combine tudo pelo chat do DesapegaUai.'
const MENSAGEM_LINK_PERIGOSO = 'Esse link foi bloqueado porque pode ser perigoso (encurtador de link, arquivo para instalar ou endereço que imita outro site). Combine pelo chat, sem links desconhecidos.'

// nome do campo como a pessoa vê, para a mensagem dizer o que revisar
const NOME_DO_CAMPO = {
  titulo: 'o título', descricao: 'a descrição', localizacao: 'o ponto de encontro', texto: 'o texto',
  nome: 'o nome', bio: 'a bio', comentario: 'o comentário', legenda: 'a legenda',
}

// ---------------------------------------------------------------- normalização

const LETRA_NO_LUGAR = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' }
// letras de outros alfabetos que parecem as nossas ("mаconha" com o "а" russo)
const PARECIDAS = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', м: 'm', т: 't', н: 'h', в: 'b', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', ո: 'n',
  α: 'a', ε: 'e', ο: 'o', ι: 'i', κ: 'k', ν: 'v', ρ: 'p', τ: 't', υ: 'u', χ: 'x', ϲ: 'c',
}
const LETRA_PARECIDA = new RegExp(`[${Object.keys(PARECIDAS).join('')}]`, 'g')
// caracteres invisíveis que dá para enfiar no meio da palavra ("mac​onha")
const INVISIVEIS = /[­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g

/** Texto comparável: sem acento, minúsculo, com as tentativas comuns de disfarce desfeitas. */
export function normalizarTexto(texto) {
  let t = String(texto ?? '')
    .normalize('NFKC') // letra larga (ｍａｃｏｎｈａ), em negrito matemático (𝐦𝐚𝐜𝐨𝐧𝐡𝐚) e ligaduras viram letra comum
    .replace(INVISIVEIS, '')
    .toLowerCase()
    .replace(LETRA_PARECIDA, (letra) => PARECIDAS[letra])
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
  // palavra que começa com letra e mistura número ou símbolo ("m4c0nh4", "p0rn0"): vira letra
  t = t.replace(/[a-z][a-z0-9@$]*/g, (palavra) => (/[0-9@$]/.test(palavra)
    ? palavra.replace(/[0134578@$]/g, (c) => LETRA_NO_LUGAR[c] ?? c)
    : palavra))
  // letra repetida 3 vezes ou mais ("maconhaaa") vira uma
  t = t.replace(/([a-z])\1{2,}/g, '$1')
  // 4 ou mais letras sozinhas em sequência ("m a c o n h a", "m.a.c.o.n.h.a") viram uma palavra
  t = t.replace(/\b(?:[a-z][\s.\-_*|/\\•,]+){3,}[a-z]\b/g, (trecho) => trecho.replace(/[^a-z]/g, ''))
  return t.replace(/\s+/g, ' ')
}

// ---------------------------------------------------------------- regras

const VOCE = '(?:voce|vc|vce|ce|tu|ti)'
const ALVO = `(?:${VOCE}|sua familia|tua familia|seus filhos|teus filhos|sua mae|tua mae|sua filha|tua filha|seu filho|teu filho|sua mulher|tua mulher|seu marido|teu marido|seu pai|teu pai)`
// "você vai morrer de rir", "te mato de saudade": não é ameaça
const SEM_DE_BRINCADEIRA = '(?! de (?:rir|saudade|vergonha|curiosidade|inveja|fome|sede|tedio|calor|frio|susto|trabalhar|estudar|cansaco|ciumes|amor|alegria|felicidade|tanto|chorar))'
// armas de pressão, airsoft, paintball e brinquedo: podem (são legais); o simulacro de arma de fogo não
const PRESSAO_OU_BRINQUEDO = /\b(?:pressao|chumbinho|airsoft|paintball|brinquedo|nerf|gel|espuma|agua|orbeez)\b/
// "pistola" de ferramenta: cola quente, pintura, solda, ar quente, massagem...
const PISTOLA_DE_FERRAMENTA = /\b(?:cola|pintura|pintar|solda|soldar|silicone|calor|ar quente|soprador|espuma|lavar|lavagem|jardim|mangueira|agua|massagem|massageadora|graxa|grampeador|grampos?|pregos?|rebites?|tinta|verniz|ar comprimido|compressor|airsoft|paintball|pressao|chumbinho|brinquedo|nerf|gel|bolhas?|termometro|infravermelho|cimento|rejunte|calafetar|vedacao|limpeza|vapor|areia|jateamento|pulverizador|pulverizacao|aerografo|esmalte|cera|polimento|ozonio|espuma)\b/
// (o "cal." e o ".40" ficam fora do \b: depois do ponto não existe fronteira de palavra)
const CONTEXTO_DE_PISTOLA = /\b(?:9 ?mm|380|calibre|taurus|glock|imbel|beretta|bersa|sig ?sauer|smith|wesson|municao|municoes|de fogo|semi ?automatica|coldre|cbc)\b|\bcal\.|\.(?:380|40|45|22)\b/
const CONTEXTO_DE_REVOLVER = /\b(?:calibre|municao|municoes|taurus|rossi|smith|wesson|coldre|arma|armas|pistola|espingarda|polvora|cartuchos?|spl|magnum|357)\b|\bcal\.|\.(?:38|32|22|357|44)\b/
const REVOLVER_QUE_PODE = /\bbeatles\b|\b(?:pressao|chumbinho|airsoft|paintball|brinquedo|nerf|gel|espuma|agua|espoleta)\b/
// "não peço pagamento adiantado", "sem sinal para reservar": quem avisa que não faz não está aplicando golpe
const NEGACAO_DE_GOLPE = /\b(?:nao|nunca|jamais|sem|nada de)\b[^.!?]{0,40}\b(?:adiantad|antecipad|antes d|sinal|frete)/
// "não é roubado", "original, não é réplica"
const NEGACAO_DE_PROIBIDO = /\b(?:nao|nunca|jamais)\b (?:e |eh |sao |foi |foram |tem nada de |eh nada de )?(?:falsificad|replica|pirata|roubad|furtad|copia)/
// réplica e "primeira linha" só contam com marca ou com o tipo de produto que costuma ser falsificado
const MARCA_OU_ITEM_DE_MARCA = /\b(?:nike|adidas|puma|mizuno|oakley|ray ?ban|rolex|louis vuitton|lv|gucci|prada|lacoste|tommy|hilfiger|chanel|dior|versace|balenciaga|jordan|yeezy|apple|iphone|airpods|jbl|tenis|relogios?|oculos|bolsas?|perfumes?|camisas? de time|chuteiras?|bones?)\b/

/**
 * Cada regra: { categoria, padrao } no texto normalizado, com
 *   exceto: se o texto todo casar, a regra não vale;
 *   tambem: o texto todo precisa casar também (contexto);
 *   original: a regra olha o texto só em minúsculas, com acento (o "revólver" com acento é a arma).
 */
const REGRAS = [
  // ------------------------------------------------ armas
  { categoria: 'armas', padrao: /\barmas? de fogo\b/ },
  { categoria: 'armas', padrao: /\b(?:fuzil|fuzis|metralhadoras?|submetralhadoras?|escopetas?|garruchas?)\b/ },
  { categoria: 'armas', padrao: /\b(?:espingardas?|carabinas?|rifles?)\b/, exceto: PRESSAO_OU_BRINQUEDO },
  { categoria: 'armas', padrao: /\bmunic(?:ao|oes)\b/, exceto: PRESSAO_OU_BRINQUEDO },
  { categoria: 'armas', padrao: /\bcartuchos? (?:de |da )?(?:calibre |cal\. ?|cbc\b)/ },
  { categoria: 'armas', padrao: /\bprojet(?:il|eis)\b/ },
  { categoria: 'armas', padrao: /\bpolvora\b/ },
  { categoria: 'armas', padrao: /\b(?:explosivos?|dinamites?|bombas? caseiras?)\b/ },
  { categoria: 'armas', padrao: /\bsimulacros?\b/ },
  { categoria: 'armas', padrao: /\breplicas? (?:de |da |do )?(?:arma|armas|pistolas?|revolver|revolveres|fuzil|fuzis|metralhadoras?|espingardas?|glock|ak ?47|ar ?15|m16)\b/, exceto: /\b(?:airsoft|paintball|gel|nerf|agua|espuma)\b/ },
  { categoria: 'armas', padrao: /\bcalibres? (?:de )?\.?(?:12|16|20|22|24|28|32|36|38|40|44|45|357|380|9 ?mm|5[.,]56|7[.,]62|308)\b/ },
  { categoria: 'armas', padrao: /\bcal\. ?\.?(?:12|16|20|22|24|28|32|36|38|40|44|45|357|380)\b/ },
  { categoria: 'armas', padrao: /(?:\.|\b)(?:38 ?spl|38 special|380 ?acp|40 ?s ?& ?w|22 ?lr|357 ?magnum|44 ?magnum)\b|\b9 ?mm parabellum\b/ },
  { categoria: 'armas', padrao: /\bpistolas?\b/, tambem: CONTEXTO_DE_PISTOLA, exceto: PISTOLA_DE_FERRAMENTA },
  { categoria: 'armas', padrao: /revólver/, original: true, exceto: REVOLVER_QUE_PODE },
  { categoria: 'armas', padrao: /\brevolver(?:es)?\b/, tambem: CONTEXTO_DE_REVOLVER, exceto: REVOLVER_QUE_PODE },

  // ------------------------------------------------ drogas
  { categoria: 'drogas', padrao: /\b(?:maconhas?|cannabis|haxixe|skunk|cocaina|crack|lsd|ecstasy|ecstasi|mdma|metanfetamina|cetamina|ketamina|psilocibina|lanca[ -]?perfumes?)\b/ },
  { categoria: 'drogas', padrao: /\bcogumelos? (?:magicos?|alucinogenos?)\b|\bcha de cogumelo\b/ },
  { categoria: 'drogas', padrao: /\b(?:anabolizantes?|esteroides? anabolizantes?|durateston|deca[ -]?durabolin|oxandrolona|stanozolol|winstrol|trembolona|boldenona|clembuterol|hemogenin|dianabol|nandrolona|testosterona injetavel)\b/ },
  { categoria: 'drogas', padrao: /\b(?:rivotril|clonazepam|ritalina|metilfenidato|venvanse|lisdexanfetamina|sibutramina|zolpidem|diazepam|alprazolam|lorazepam|tramadol|codeina|oxicodona|tarja preta)\b/ },

  // ------------------------------------------------ sexual
  { categoria: 'sexual', padrao: /\bporn(?:o|os|ografia|ografias|ografico|ografica|ograficos|ograficas)\b/ },
  { categoria: 'sexual', padrao: /\b(?:xvideos|xhamster|pornhub|redtube|brazzers|onlyfans|only fans)\b/ },
  { categoria: 'sexual', padrao: /\bconteudos? (?:adultos?|\+ ?18|18 ?\+|eroticos?|sexuais|sexual|hot|explicitos?)(?![a-z])/ },
  { categoria: 'sexual', padrao: /\bsexo (?:explicito|oral|anal|virtual|pago|a tres|ao vivo)\b/ },
  { categoria: 'sexual', padrao: /\b(?:videos?|fotos?|filmes?) (?:de |com )?sexo\b/ },
  { categoria: 'sexual', padrao: /\b(?:fotos?|videos?) (?:intimas?|intimos?|nuas?|nus|peladas?|pelados?|hot|safadas?|proibidas?)\b/ },
  { categoria: 'sexual', padrao: /\b(?:mand[ao]|mande|mandar|vend[oe]|vendem|vender|venda|troc[oa]|trocar|pack|packs|tenho|tem|quer|quero|compro|comprar)(?: (?:de|meus?|minhas?|uns|umas|seus?|suas?))? nudes\b/ },
  { categoria: 'sexual', padrao: /\bpacks? (?:do|de|dos) (?:pe|pes|pezinho|pezinhos)\b/ },
  { categoria: 'sexual', padrao: /\b(?:garotas?|garotos?|meninas?|mocas?) de programa\b|\bfaco programa\b(?! (?:de|em|para|pra|no|na|com|do|da)\b)/ },
  { categoria: 'sexual', padrao: /\bacompanhantes? (?:de luxo|vip|sensual|liberal|completa|completo)\b/ },
  { categoria: 'sexual', padrao: /\b(?:chamadas?|ligacao|ligacoes|video ?chamadas?) (?:de video )?(?:hot|quente|intima|sensual|safada|picante)\b/ },
  { categoria: 'sexual', padrao: /\b(?:putaria|punhetas?|siririca|boquetes?|surubas?|surubao)\b/ },

  // ------------------------------------------------ ameaça e violência
  // (sem "furar" e "executar": "vou te furar a orelha" é piercing e "te executar o serviço" é trabalho)
  { categoria: 'ameaca', padrao: new RegExp(`\\bte (?:matar|mato|esfaquear|esfaqueio|estuprar|estupro|espancar|espanco|arrebentar|arrebento|enforcar|enforco|degolar|degolo)\\b${SEM_DE_BRINCADEIRA}`) },
  { categoria: 'ameaca', padrao: new RegExp(`\\b(?:matar|mato|esfaquear|esfaqueio|espancar|espanco|estuprar|arrebentar|arrebento|degolar|enforcar) (?:o |a )?${ALVO}\\b${SEM_DE_BRINCADEIRA}`) },
  { categoria: 'ameaca', padrao: /\bte (?:dar|dou|meter|meto|enfiar|enfio|acertar|acerto) (?:um |uns |dois |tres |varios |umas |uma )?(?:tiros?|balas?|chumbo|facadas?|porradas?)\b/ },
  { categoria: 'ameaca', padrao: new RegExp(`\\b(?:tiros?|balas?|chumbo|facadas?) (?:em|no|na|na sua|na tua) (?:${VOCE}|sua cara|tua cara|sua cabeca|tua cabeca|sua testa|tua testa)\\b`) },
  { categoria: 'ameaca', padrao: /\bte (?:encher|encho|enchendo) de (?:balas?|tiros?|chumbo|porradas?|facadas?|pancadas?)\b/ },
  { categoria: 'ameaca', padrao: /\b(?:vou|vo|vamos|eu vou|irei|vai) te (?:bater|socar|surrar|espancar)\b(?! (?:um|uma|uns|umas|o|os|a|as|no|na)\b)/ },
  { categoria: 'ameaca', padrao: /\bquebrar (?:a |toda a )?(?:sua|tua) cara\b|\bte (?:quebrar|quebro) (?:a cara|todo|toda|inteiro|inteira|na porrada|no pau)\b/ },
  // (só com "você": "o time vai levar uma surra" é conversa de futebol)
  { categoria: 'ameaca', padrao: new RegExp(`\\b${VOCE} (?:vai|vais|ira) (?:levar|tomar|apanhar) (?:uma |um )?(?:porrada|surra|pancada|tiro|facada)\\b`) },
  { categoria: 'ameaca', padrao: new RegExp(`\\b${VOCE} (?:vai|vais|ira) morrer\\b${SEM_DE_BRINCADEIRA}`) },
  { categoria: 'ameaca', padrao: new RegExp(`\\b(?:vou|vamos|eu vou) acabar com (?:a )?(?:${VOCE}|sua vida|tua vida|sua raca|tua raca|sua familia|tua familia)\\b`) },
  { categoria: 'ameaca', padrao: new RegExp(`\\bvai se matar\\b${SEM_DE_BRINCADEIRA}`) },
  { categoria: 'ameaca', padrao: /\bvou te cacar\b/ },
  { categoria: 'ameaca', padrao: /\b(?:vou|vamos) (?:queimar|incendiar|tacar fogo n[ao]|botar fogo n[ao]|por fogo n[ao]) (?:sua|tua) (?:casa|familia)\b/ },

  // ------------------------------------------------ golpe (29/11): o que as dicas de segurança mandam desconfiar
  // ("aceito pix" pode; "não peço pagamento adiantado" também)
  { categoria: 'golpe', padrao: /\b(?:pagamentos?|pagar|pague|paga|pago|pix|depositos?|depositar|deposite|transferencias?|transferir|transfira|sinal)\b(?: [a-z0-9$]+){0,3} (?:adiantad[oa]s?|antecipad[oa]s?|antes (?:da|de|do) (?:entrega|ver|retirada|retirar|buscar|envio|enviar|receber|produto))\b/, exceto: NEGACAO_DE_GOLPE },
  { categoria: 'golpe', padrao: /\bsinal (?:de [a-z0-9$ ]{1,12} )?(?:para|pra|p\/) (?:reservar|garantir|segurar|separar)\b/, exceto: NEGACAO_DE_GOLPE },
  { categoria: 'golpe', padrao: /\b(?:pague|pagar|paga|deposite|depositar)\b[^.!?]{0,15}\bfrete\b[^.!?]{0,20}\b(?:antes|primeiro|adiantado|antecipado)\b/, exceto: NEGACAO_DE_GOLPE },
  // o golpe do código: "me passa o código que chegou no seu celular" (rouba o WhatsApp ou a conta)
  { categoria: 'golpe', padrao: /\b(?:manda|mande|mandar|me passa|passa|passar|envia|envie|enviar|informa|informe|qual e|qual o|me fala|fala)\b[^.?!]{0,20}\bcodigo\b[^.?!]{0,25}\b(?:chegou|recebeu|receber|sms|whatsapp|zap|verificacao|confirmacao|seguranca|celular)\b/ },

  // ------------------------------------------------ produto que não pode ser vendido (29/11, regras para anunciar)
  { categoria: 'proibido', padrao: /\b(?:falsificad[oa]s?|produtos? piratas?|pirataria|(?:dvds?|cds?|jogos?|filmes?|games?) piratas?)\b/, exceto: NEGACAO_DE_PROIBIDO },
  { categoria: 'proibido', padrao: /\b(?:replicas?|primeira linha|1a linha|copia fiel)\b/, tambem: MARCA_OU_ITEM_DE_MARCA, exceto: NEGACAO_DE_PROIBIDO },
  { categoria: 'proibido', padrao: /\b(?:roubad[oa]s?|furtad[oa]s?|sem procedencia|procedencia duvidosa|imei bloqueado|bloquead[oa] (?:por|pela|pelo) (?:roubo|furto|operadora|anatel|imei)|icloud bloqueado|bloquead[oa] no icloud)\b/, exceto: NEGACAO_DE_PROIBIDO },
  { categoria: 'proibido', padrao: /\b(?:vendo|venda|vende|vendemos|faco|fazemos|emito|emitimos|tiro|tiramos)\b[^.!?]{0,20}\b(?:cnh|carteira de motorista|diplomas?|atestados?(?: medicos?)?|receitas? medicas?|rg|certidao|certidoes|passaportes?|carteirinha de estudante)\b/, exceto: /\b(?:porta|capa|capinha|suporte|case|protetor)\b/ },
  { categoria: 'proibido', padrao: /\b(?:vapes?|vaper|pods? descartaveis?|cigarros? eletronicos?|ignite|elf ?bar|juul|nic salt|essencias? (?:para|pra|de) vape|narguile eletronico)\b/ },
]

/**
 * Confere um texto. Devolve null (pode) ou a categoria do que não pode ('armas', 'drogas', 'sexual', 'ameaca').
 * onde: 'anuncio', 'procura', 'lista', 'chat', 'perfil' ou 'avaliacao' (cada lugar tem as suas regras).
 */
export function categoriaProibida(texto, onde = 'anuncio') {
  if (texto === null || texto === undefined || texto === '') return null
  const valem = REGRAS_POR_LUGAR[onde] ?? REGRAS_POR_LUGAR.anuncio
  const normal = normalizarTexto(texto)
  const original = String(texto).normalize('NFC').replace(INVISIVEIS, '').toLowerCase()
  for (const regra of REGRAS) {
    if (!valem.includes(regra.categoria)) continue
    if (!regra.padrao.test(regra.original ? original : normal)) continue
    if (regra.tambem && !regra.tambem.test(normal)) continue
    if (regra.exceto && regra.exceto.test(normal)) continue
    return regra.categoria
  }
  return null
}

// ---------------------------------------------------------------- links

// o fim de endereço que conta como link (".com", ".com.br", ".io"...); sem ele, "R.Silva/centro" e "1.80/2.00" passam
const FINAIS = '(?:com|net|org|br|io|me|ly|gl|co|info|biz|xyz|top|site|online|app|link|click|shop|store|live|tk|ml|ga|cf|gq|ru|cn|vip|club|digital|website|space|fun|page|dev|ai|tv|us|uk|pt|de|gd|at|cc|id)'
const PADROES_DE_LINK = [
  /\b(?:https?:\/\/|www\.)[^\s<>"']+/g, // http://… e www.…
  /\b(?:javascript|vbscript|data):[^\s<>"']*/g, // endereço que roda código
  // endereço com caminho (exemplo.com/algo); sem caminho, "celular.Com nota" (ponto sem espaço) não vira link
  new RegExp(`(?<![@\\w.-])(?:[a-z0-9-]+\\.)+${FINAIS}(?:\\.[a-z]{2})?\\/[^\\s<>"']*`, 'g'),
  /(?<![@\w.-])(?:[a-z0-9-]+\.)+com\.br\b/g, // loja.com.br
  // encurtadores e contato de fora mesmo sem caminho
  /(?<![@\w.-])(?:bit\.ly|tinyurl\.com|cutt\.ly|is\.gd|t\.co|goo\.gl|ow\.ly|rb\.gy|shorturl\.at|tiny\.cc|t\.ly|s\.id|v\.gd|wa\.me|t\.me|chat\.whatsapp\.com|instagram\.com|facebook\.com|fb\.me)\b/g,
]
const ENCURTADORES = /^(?:bit\.ly|tinyurl\.com|cutt\.ly|is\.gd|t\.co|goo\.gl|ow\.ly|rb\.gy|shorturl\.at|tiny\.cc|t\.ly|s\.id|v\.gd|encurtador\.com\.br|encurta\.net|u\.to|lnkd\.in|abre\.ai)$/
const ARQUIVO_PARA_INSTALAR = /\.(?:exe|apk|bat|cmd|scr|msi|js|vbs|jar|ps1|dmg|iso|hta|lnk|sh)(?:[?#]|$)/
const NOSSO_DOMINIO = /(?:^|\.)desapegauai\.com\.br$/

export function linksDoTexto(texto) {
  const minusculo = String(texto ?? '').normalize('NFKC').replace(INVISIVEIS, '').toLowerCase()
  return [...new Set(PADROES_DE_LINK.flatMap((padrao) => minusculo.match(padrao) ?? []))]
}

// link perigoso: encurtador (esconde o destino), número de IP, domínio com letra disfarçada (xn--), usuário@ antes
// do domínio (http://desapegauai.com.br@golpe.com), arquivo para instalar, endereço que roda código ou imita o DesapegaUai
export function linkPerigoso(link) {
  if (/^(?:javascript|vbscript|data):/.test(link)) return true
  const semEsquema = link.replace(/^https?:\/\//, '').replace(/^www\./, '')
  const [autoridade, ...resto] = semEsquema.split('/')
  if (autoridade.includes('@')) return true
  const dominio = autoridade.replace(/:\d+$/, '')
  if (ENCURTADORES.test(dominio)) return true
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(dominio) || dominio.includes('xn--')) return true
  if (/desapega/.test(dominio) && !NOSSO_DOMINIO.test(dominio)) return true
  return ARQUIVO_PARA_INSTALAR.test(`/${resto.join('/')}`)
}

function exigirLinksPermitidos(campo, texto, { onde, usuarioId }) {
  const links = linksDoTexto(texto)
  if (!links.length) return
  const semLink = LUGARES_SEM_LINK.includes(onde)
  if (!semLink && !links.some(linkPerigoso)) return
  registrar('moderacao.link_recusado', { onde, campo, perigoso: links.some(linkPerigoso), usuario_id: usuarioId })
  const revisar = NOME_DO_CAMPO[campo] ? ` Revise ${NOME_DO_CAMPO[campo]}.` : ''
  const erro = erroHttp(422, `${semLink ? MENSAGEM_SEM_LINK : MENSAGEM_LINK_PERIGOSO}${revisar}`)
  erro.codigo = semLink ? 'LINK_NAO_PERMITIDO' : 'LINK_PERIGOSO'
  erro.campos = [campo]
  throw erro
}

/**
 * Recusa (422, CONTEUDO_PROIBIDO) se algum dos campos tiver o que não pode, e (422, LINK_NAO_PERMITIDO ou
 * LINK_PERIGOSO) se tiver link onde não pode.
 * campos: { titulo: '...', descricao: '...' } (vazio e null passam).
 */
export function exigirTextoPermitido(campos, { onde = 'anuncio', usuarioId = null } = {}) {
  for (const [campo, texto] of Object.entries(campos)) {
    const categoria = categoriaProibida(texto, onde)
    if (!categoria) {
      if (texto) exigirLinksPermitidos(campo, texto, { onde, usuarioId })
      continue
    }
    registrar('moderacao.texto_recusado', { onde, campo, categoria, usuario_id: usuarioId })
    const revisar = NOME_DO_CAMPO[campo] ? ` Revise ${NOME_DO_CAMPO[campo]}.` : ''
    const erro = erroHttp(422, `${MENSAGENS[categoria]}${revisar}`)
    erro.codigo = 'CONTEUDO_PROIBIDO'
    erro.campos = [campo]
    throw erro
  }
}
