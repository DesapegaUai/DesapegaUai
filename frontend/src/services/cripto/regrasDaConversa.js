// Que tipo de mensagem é cada uma, numa conversa com criptografia de ponta a ponta.
//
// Com a criptografia ligada, todo texto novo vai cifrado. Texto aberto só é aceito como histórico:
// de antes da primeira mensagem cifrada da conversa e de antes do início da criptografia neste aparelho.
// Fora disso ele é RECUSADO (não aparece como mensagem), porque só pode ter sido colocado por fora do
// fluxo normal, por exemplo pelo próprio servidor.
//
// - 'cifrada'   texto com criptografia de ponta a ponta (ainda passa pelo registro e pela confiança na chave)
// - 'midia'     foto, vídeo ou áudio, com a legenda: não têm criptografia de ponta a ponta (moderação no servidor)
// - 'historica' texto aberto de antes da criptografia: aparece marcado como sem proteção
// - 'recusada'  texto aberto onde só pode haver texto cifrado
// - 'apagada'   "apagada para todos"

export function classificar(mensagem, { fronteiraId = null, inicio = null } = {}) {
  if (mensagem.apagada) return 'apagada'
  if (mensagem.foto || mensagem.video || mensagem.audio) return 'midia'
  if (mensagem.cifra) return 'cifrada'
  if (fronteiraId !== null && mensagem.id > fronteiraId) return 'recusada'
  if (inicio !== null && new Date(mensagem.enviada_em).getTime() >= inicio) return 'recusada'
  return 'historica'
}

// Fronteira da conversa: o id da primeira mensagem cifrada que este aparelho já viu nela (fica guardada,
// para o servidor não conseguir "mudar a fronteira" escondendo as cifradas antigas).
export function fronteira(mensagens, fronteiraGuardada = null) {
  let menor = fronteiraGuardada
  for (const mensagem of mensagens) {
    if (mensagem.cifra && (menor === null || mensagem.id < menor)) menor = mensagem.id
  }
  return menor
}
