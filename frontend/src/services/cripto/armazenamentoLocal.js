// Memória do aparelho para a criptografia do chat (IndexedDB "desapegauai-cripto").
//
// Guarda, separado por conta (duas contas no mesmo navegador não se misturam):
// - chaves:    as minhas chaves (a privada como CryptoKey não exportável), uma por id de chave;
// - contas:    a chave ativa e o início da criptografia neste aparelho;
// - conversas: o registro das mensagens aceitas (id de dentro da cifra -> mensagem do servidor e edição)
//              e a fronteira (id da primeira mensagem cifrada que este aparelho viu na conversa);
// - contatos:  a confiança nas chaves de cada contato (confiancaNasChaves.js).
//
// Regras de segurança deste arquivo:
// - Avaliar e gravar acontece numa ÚNICA transação de escrita: o navegador não deixa duas transações de
//   escrita no mesmo lugar rodarem juntas, nem em abas diferentes. Por isso a regra roda síncrona dentro
//   dela (a mensagem é aberta antes, fora da transação). Duas abas nunca aceitam o mesmo id em mensagens
//   diferentes.
// - O banco tem versão. A migração de uma versão para outra só cria; nunca apaga o que já está guardado.
// - O BroadcastChannel só avisa as outras abas para atualizar a tela. A segurança não depende dele.
import { aceitarPrimeiroUso, avaliarChaveAtual } from './confiancaNasChaves.js'
import { avaliarEmOrdem, registroVazio } from './registroDeMensagens.js'

export const NOME_DO_BANCO = 'desapegauai-cripto'
export const VERSAO_DO_BANCO = 1

// Uma função por versão. Nunca apague um objectStore aqui: o registro precisa sobreviver às atualizações.
export const MIGRACOES = {
  1: (banco) => {
    for (const loja of ['chaves', 'contas', 'conversas', 'contatos']) {
      if (!banco.objectStoreNames.contains(loja)) banco.createObjectStore(loja)
    }
  },
}

const chaveDe = (...partes) => partes.join(':')
const canal = typeof BroadcastChannel === 'function' ? new BroadcastChannel(NOME_DO_BANCO) : null

let conexao = null

// versao e migracoes só mudam nos testes (para simular uma versão nova do site)
export function abrirBanco({ versao = VERSAO_DO_BANCO, migracoes = MIGRACOES } = {}) {
  if (conexao && conexao.versao === versao) return conexao.promessa
  fecharBanco()
  const promessa = new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(NOME_DO_BANCO, versao)
    pedido.onupgradeneeded = (evento) => {
      for (let v = evento.oldVersion + 1; v <= versao; v++) migracoes[v]?.(pedido.result)
    }
    pedido.onsuccess = () => {
      const banco = pedido.result
      // outra aba abriu uma versão nova: esta fecha para a atualização não ficar presa
      banco.onversionchange = () => { banco.close(); conexao = null }
      resolver(banco)
    }
    pedido.onerror = () => rejeitar(pedido.error)
    pedido.onblocked = () => rejeitar(new Error('O banco do aparelho está aberto em outra aba com uma versão antiga.'))
  })
  conexao = { versao, promessa }
  return promessa
}

export function fecharBanco() {
  if (!conexao) return
  const anterior = conexao
  conexao = null
  anterior.promessa.then((banco) => banco.close(), () => {})
}

// Sem IndexedDB (algumas janelas anônimas, navegador antigo), a criptografia NÃO liga: sem o registro
// guardado, fechar o navegador apagaria a proteção contra repetição e a confiança nas chaves. Quem chama
// mostra o aviso e não ativa; não existe modo "pela metade".
export async function armazenamentoDisponivel() {
  try {
    if (typeof indexedDB === 'undefined') return false
    await abrirBanco()
    return true
  } catch {
    return false
  }
}

// Pede ao navegador para não apagar estes dados quando faltar espaço. Devolve true se ele aceitou.
// O Firefox pergunta para a pessoa e só responde depois que ela escolhe: por isso a espera tem limite
// (nada depende disto para funcionar) e o pedido deve ser feito num clique (tela de ativação).
export async function pedirArmazenamentoPersistente({ esperarMs = 1500 } = {}) {
  try {
    if (await navigator.storage?.persisted?.()) return true
    const pedido = navigator.storage?.persist?.()
    if (!pedido) return false
    const limite = new Promise((resolver) => setTimeout(() => resolver(false), esperarMs))
    return Boolean(await Promise.race([pedido, limite]))
  } catch {
    return false
  }
}

// Roda `trabalho(lojas, concluir)` dentro de uma transação. O trabalho só pode usar pedidos do IndexedDB
// e código síncrono (um await de outra coisa encerraria a transação). Resolve com o valor de concluir()
// depois que a transação gravou de verdade.
async function naTransacao(nomes, modo, trabalho) {
  const banco = await abrirBanco()
  return new Promise((resolver, rejeitar) => {
    const transacao = banco.transaction(nomes, modo)
    const lojas = Object.fromEntries(nomes.map((nome) => [nome, transacao.objectStore(nome)]))
    let valor
    transacao.oncomplete = () => resolver(valor)
    transacao.onerror = () => rejeitar(transacao.error)
    transacao.onabort = () => rejeitar(transacao.error ?? new Error('Transação cancelada.'))
    try {
      trabalho(lojas, (v) => { valor = v })
    } catch (erro) {
      transacao.abort()
      rejeitar(erro)
    }
  })
}

function avisarOutrasAbas(tipo, chave) {
  try { canal?.postMessage({ tipo, chave }) } catch { /* a segurança não depende do aviso */ }
}

// As outras abas chamam `quandoMudar(evento)` depois de cada gravação. Devolve a função para parar de ouvir.
export function ouvirMudancas(quandoMudar) {
  if (!canal) return () => {}
  const ouvir = (evento) => quandoMudar(evento.data)
  canal.addEventListener('message', ouvir)
  return () => canal.removeEventListener('message', ouvir)
}

// ---------------------------------------------------------------- minhas chaves e conta

// chave: { chaveId, publica (Uint8Array), impressao, privada (CryptoKey não exportável) }. Vira a ativa.
export async function guardarMinhaChave(usuarioId, chave) {
  await naTransacao(['chaves', 'contas'], 'readwrite', (lojas) => {
    lojas.chaves.put({ ...chave, usuarioId, guardadaEm: Date.now() }, chaveDe(usuarioId, chave.chaveId))
    const pedido = lojas.contas.get(usuarioId)
    pedido.onsuccess = () => lojas.contas.put({ ...(pedido.result ?? {}), chaveAtivaId: chave.chaveId }, usuarioId)
  })
  avisarOutrasAbas('chaves', usuarioId)
}

export function minhasChaves(usuarioId) {
  return naTransacao(['chaves'], 'readonly', (lojas, concluir) => {
    const pedido = lojas.chaves.getAll(IDBKeyRange.bound(`${usuarioId}:`, `${usuarioId}:￿`))
    pedido.onsuccess = () => concluir(pedido.result)
  })
}

export async function minhaChaveAtiva(usuarioId) {
  return naTransacao(['chaves', 'contas'], 'readonly', (lojas, concluir) => {
    const conta = lojas.contas.get(usuarioId)
    conta.onsuccess = () => {
      if (!conta.result?.chaveAtivaId) return concluir(null)
      const chave = lojas.chaves.get(chaveDe(usuarioId, conta.result.chaveAtivaId))
      chave.onsuccess = () => concluir(chave.result ?? null)
    }
  })
}

// A cada carregamento: a chave que o servidor diz ser a minha é a que está neste aparelho?
// 'ok' | 'sem_chave_neste_aparelho' (aparelho novo: recuperar pelo PIN ou criar outra) |
// 'diferente' (o servidor mostra aos outros uma chave que não é a deste aparelho: alerta e não envia).
// A impressão vem calculada pelo aparelho a partir da pública que o servidor mandou, nunca a do servidor.
export async function conferirMinhaChave(usuarioId, impressaoDaPublicaDoServidor) {
  const minha = await minhaChaveAtiva(usuarioId)
  if (!minha) return 'sem_chave_neste_aparelho'
  return minha.impressao === impressaoDaPublicaDoServidor ? 'ok' : 'diferente'
}

// O começo da criptografia neste aparelho (para recusar texto aberto mais novo que ele). Na primeira vez
// grava a hora de agora; depois devolve sempre a mesma.
export function inicioDaCriptografia(usuarioId, agora = Date.now()) {
  return naTransacao(['contas'], 'readwrite', (lojas, concluir) => {
    const pedido = lojas.contas.get(usuarioId)
    pedido.onsuccess = () => {
      const conta = pedido.result ?? {}
      if (!conta.inicio) lojas.contas.put({ ...conta, inicio: agora }, usuarioId)
      concluir(conta.inicio ?? agora)
    }
  })
}

// ---------------------------------------------------------------- conversas (repetição e fronteira)

export function lerConversa(usuarioId, conversaId) {
  return naTransacao(['conversas'], 'readonly', (lojas, concluir) => {
    const pedido = lojas.conversas.get(chaveDe(usuarioId, conversaId))
    pedido.onsuccess = () => concluir(pedido.result ?? { registro: registroVazio(), fronteiraId: null })
  })
}

// Avalia as mensagens já abertas ([{ mensagemId, id, edicao }]) contra o registro guardado e grava o
// resultado, tudo na mesma transação. idsCifradas: ids do servidor das mensagens cifradas vistas agora
// (a fronteira só desce, nunca sobe). Devolve { resultados: Map(mensagemId -> resultado), fronteiraId }.
export async function avaliarERegistrar(usuarioId, conversaId, abertas, { idsCifradas = [] } = {}) {
  const chave = chaveDe(usuarioId, conversaId)
  const saida = await naTransacao(['conversas'], 'readwrite', (lojas, concluir) => {
    const pedido = lojas.conversas.get(chave)
    pedido.onsuccess = () => {
      const atual = pedido.result ?? { registro: registroVazio(), fronteiraId: null }
      const { registro, resultados } = avaliarEmOrdem(atual.registro, abertas)
      let fronteiraId = atual.fronteiraId
      for (const id of idsCifradas) if (fronteiraId === null || id < fronteiraId) fronteiraId = id
      lojas.conversas.put({ registro, fronteiraId, atualizadoEm: Date.now() }, chave)
      concluir({ resultados, fronteiraId })
    }
  })
  avisarOutrasAbas('conversa', chave)
  return saida
}

// ---------------------------------------------------------------- contatos (confiança nas chaves)

export function lerContato(usuarioId, contatoId) {
  return naTransacao(['contatos'], 'readonly', (lojas, concluir) => {
    const pedido = lojas.contatos.get(chaveDe(usuarioId, contatoId))
    pedido.onsuccess = () => concluir(pedido.result ?? null)
  })
}

// Muda a confiança num contato dentro de uma transação. `mudar(registroAtual)` é uma função pura de
// confiancaNasChaves.js (devolve o registro novo, ou o mesmo se nada muda). Devolve o registro gravado.
export async function decidirSobreContato(usuarioId, contatoId, mudar) {
  const chave = chaveDe(usuarioId, contatoId)
  const registro = await naTransacao(['contatos'], 'readwrite', (lojas, concluir) => {
    const pedido = lojas.contatos.get(chave)
    pedido.onsuccess = () => {
      const novo = mudar(pedido.result ?? null)
      if (novo !== pedido.result) lojas.contatos.put(novo, chave)
      concluir(novo)
    }
  })
  avisarOutrasAbas('contato', chave)
  return registro
}

// A chave que o servidor apresenta agora para o contato: primeiro uso grava como aceita; troca vira
// pendente (o envio trava até uma decisão explícita). Devolve { situacao, registro }.
export async function conferirChaveDoContato(usuarioId, contatoId, impressao) {
  let situacao
  const registro = await decidirSobreContato(usuarioId, contatoId, (atual) => {
    const avaliacao = avaliarChaveAtual(atual, impressao)
    situacao = avaliacao
    if (avaliacao.situacao === 'primeiro_uso') return aceitarPrimeiroUso(impressao)
    if (avaliacao.situacao === 'mudou' && atual.pendente !== impressao) return { ...atual, pendente: impressao }
    return atual
  })
  return { situacao, registro }
}
