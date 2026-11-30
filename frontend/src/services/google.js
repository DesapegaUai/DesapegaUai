// Botão do Google (Google Identity Services), usado pela tela de entrar e pela janela "Confirme que é você".

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

// Coloca o script do Google na página.
// A variável scriptGoogle guarda o carregamento para o script não ser colocado duas vezes.
// Em desenvolvimento o React roda os efeitos duas vezes de propósito (é o StrictMode),
// então sem esse cuidado o script seria carregado em dobro.
let scriptGoogle = null
export function carregarGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!scriptGoogle) {
    scriptGoogle = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.onload = resolve
      script.onerror = () => {
        script.remove()
        scriptGoogle = null // se deu erro, deixa tentar de novo depois
        reject(new Error('Não foi possível carregar o login do Google. Confira sua internet.'))
      }
      document.head.appendChild(script)
    })
  }
  return scriptGoogle
}

// O Google só deixa chamar o initialize() uma vez por página.
// Por isso ele é chamado uma vez só, e a resposta do Google vai para a função
// guardada em repassarCredencial, que é a da tela (ou janela) aberta no momento.
let repassarCredencial = null
let googleIniciado = false
export function iniciarGoogle() {
  if (googleIniciado) return
  googleIniciado = true
  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (resposta) => repassarCredencial?.(resposta),
  })
}

// A próxima credencial vai para esta função; devolve a função que desliga (ao fechar a tela)
export function receberCredencialCom(funcao) {
  repassarCredencial = funcao
  return () => {
    if (repassarCredencial === funcao) repassarCredencial = null
  }
}
