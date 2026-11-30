// Os serviços de push dos navegadores. O endereço do aparelho (endpoint) vem do site, e é para ele que a API
// manda cada aviso. Aceitando qualquer endereço, uma conta fazia o servidor chamar outros sites (ou serviços
// de dentro da rede dele) toda vez que chegasse uma mensagem. Por isso só valem os endereços de verdade.
const SERVICOS_DE_PUSH = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge no Android, Opera, Samsung Internet e Brave
  /^android\.googleapis\.com$/, // Chrome antigo
  /(^|\.)push\.services\.mozilla\.com$/, // Firefox
  /\.notify\.windows\.com$/, // Edge no Windows
  /\.push\.apple\.com$/, // Safari (Mac, iPhone e iPad)
]

// por conta; passou disso, o mais antigo sai (cada aviso vira um pedido de saída por aparelho)
export const MAXIMO_DE_APARELHOS = 10

export function ehServicoDePush(endereco) {
  try {
    const url = new URL(endereco)
    // sem porta, usuário ou senha no endereço: os serviços de push não usam nada disso
    return url.protocol === 'https:' && url.port === '' && url.username === '' && url.password === ''
      && SERVICOS_DE_PUSH.some((servico) => servico.test(url.hostname))
  } catch {
    return false
  }
}
