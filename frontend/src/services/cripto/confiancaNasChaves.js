// Confiança nas chaves públicas dos contatos (o servidor entrega as chaves, mas não é ele quem decide se
// uma chave é confiável).
//
// Por contato, o aparelho guarda as impressões que já aceitou e o estado de cada uma:
// - 'aceita':    vista no primeiro uso (ou aceita depois de uma troca), sem conferir o código;
// - 'conferida': as duas pessoas compararam o código de segurança por um canal confiável
//                (pessoalmente ou numa ligação) e marcaram como igual.
//
// Quando o servidor apresenta uma chave diferente da atual, a troca fica PENDENTE:
// - o envio para essa pessoa trava;
// - as mensagens que chegaram com a chave nova ficam retidas (não aparecem);
// - só destrava com uma decisão explícita: conferir o código da chave nova ou aceitá-la sem conferir.
// As chaves antigas continuam aceitas para as mensagens antigas.
//
// Funções puras: recebem o registro do contato e devolvem um novo. Quem chama guarda no IndexedDB.

export function avaliarChaveAtual(registro, impressao) {
  if (!registro) return { situacao: 'primeiro_uso' }
  if (registro.pendente === impressao || registro.atual !== impressao) {
    const anterior = registro.atual
    return { situacao: 'mudou', anterior, anteriorConferida: registro.chaves[anterior]?.estado === 'conferida', nova: impressao }
  }
  return { situacao: 'ok', estado: registro.chaves[impressao].estado }
}

export function aceitarPrimeiroUso(impressao, agora = Date.now()) {
  return { atual: impressao, pendente: null, chaves: { [impressao]: { estado: 'aceita', desde: agora } } }
}

export function marcarPendente(registro, impressao) {
  if (registro.atual === impressao && !registro.pendente) return registro
  return { ...registro, pendente: impressao }
}

export function aceitarSemConferir(registro, impressao, agora = Date.now()) {
  const anterior = registro.chaves[impressao]
  return {
    atual: impressao,
    pendente: null,
    chaves: { ...registro.chaves, [impressao]: anterior?.estado === 'conferida' ? anterior : { estado: 'aceita', desde: anterior?.desde ?? agora } },
  }
}

export function marcarConferida(registro, impressao, agora = Date.now()) {
  const base = registro ?? { atual: impressao, pendente: null, chaves: {} }
  const anterior = base.chaves[impressao]
  return {
    atual: impressao,
    pendente: null,
    chaves: { ...base.chaves, [impressao]: { estado: 'conferida', desde: anterior?.desde ?? agora, conferidaEm: agora } },
  }
}

// Mandar mensagem só com a chave atual aceita e sem troca pendente.
export function podeEnviar(registro, impressaoDoServidor) {
  return Boolean(registro) && !registro.pendente && registro.atual === impressaoDoServidor && Boolean(registro.chaves[impressaoDoServidor])
}

// Mostrar uma mensagem do contato só se a chave usada nela já foi aceita (ou conferida) neste aparelho.
export function podeMostrar(registro, impressaoDaMensagem) {
  return Boolean(registro?.chaves?.[impressaoDaMensagem]) && registro.pendente !== impressaoDaMensagem
}

export function estadoDaChave(registro, impressao) {
  return registro?.chaves?.[impressao]?.estado ?? null
}
