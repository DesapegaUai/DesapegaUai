// throw erroHttp(404, 'Anúncio não encontrado.') responde { "erro": "Anúncio não encontrado." } com status 404
export function erroHttp(status, mensagem) {
  const erro = new Error(mensagem)
  erro.status = status
  erro.daApi = true // mensagem escrita por nós, para a pessoa ler (o tratador de erros usa no 503)
  return erro
}
