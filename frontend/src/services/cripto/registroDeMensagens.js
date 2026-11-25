// Registro, por conversa, das mensagens cifradas que este aparelho já aceitou.
//
// Cada cifra leva dentro um id aleatório de 16 bytes, criado por quem enviou, e o número da edição
// (protocolo.js). O registro liga esse id à mensagem do servidor em que ele apareceu primeiro. Assim:
// - "repetida": a mesma cifra (mesmo id) aparece em outra mensagem do servidor: é cópia de uma antiga;
// - "trocada": a mensagem do servidor que já tinha um id aparece com outro: o conteúdo foi substituído;
// - "edicao_antiga": uma edição com número menor que o da última aceita: não substitui a mais nova.
// O horário (do aparelho ou do servidor) não entra na decisão.
//
// Funções puras: recebem o registro e devolvem um registro novo. Quem chama guarda no IndexedDB.

export function registroVazio() {
  return { porId: {}, porMensagem: {} }
}

// mensagemId: id da mensagem no servidor; id e edicao: os que vieram de dentro da cifra
export function avaliar(registro, { mensagemId, id, edicao }) {
  const chaveDaMensagem = String(mensagemId)
  const idJaVisto = registro.porMensagem[chaveDaMensagem]
  if (idJaVisto !== undefined && idJaVisto !== id) return { aceita: false, motivo: 'trocada' }
  const anterior = registro.porId[id]
  if (anterior && anterior.mensagemId !== mensagemId) return { aceita: false, motivo: 'repetida' }
  if (anterior && edicao < anterior.edicao) return { aceita: false, motivo: 'edicao_antiga' }
  return { aceita: true, nova: !anterior, editada: Boolean(anterior) && edicao > anterior.edicao }
}

export function registrar(registro, { mensagemId, id, edicao }) {
  const anterior = registro.porId[id]
  return {
    porId: { ...registro.porId, [id]: { mensagemId, edicao: Math.max(edicao, anterior?.edicao ?? 0) } },
    porMensagem: { ...registro.porMensagem, [String(mensagemId)]: id },
  }
}

// A próxima edição de uma mensagem minha: sempre maior que a última que este aparelho aceitou.
export function proximaEdicao(registro, id) {
  return (registro.porId[id]?.edicao ?? 0) + 1
}

// Avalia uma lista (já aberta) na ordem do servidor, para a primeira aparição de cada id valer.
// abertas: [{ mensagemId, id, edicao }]. Devolve o registro novo e o resultado de cada mensagem.
export function avaliarEmOrdem(registro, abertas) {
  let atual = registro
  const resultados = new Map()
  for (const aberta of [...abertas].sort((a, b) => a.mensagemId - b.mensagemId)) {
    const resultado = avaliar(atual, aberta)
    if (resultado.aceita) atual = registrar(atual, aberta)
    resultados.set(aberta.mensagemId, resultado)
  }
  return { registro: atual, resultados }
}
