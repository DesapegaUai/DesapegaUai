import { useLocation } from 'react-router';

// Atalhos do topo no computador, nesta ordem: Início, Avisos, Mensagens, Favoritos e Perfil.
// Devolve o atalho da página aberta, que fica com a bolha verde claro (-1: nenhum; Avisos é uma caixa, não uma página).
export function atalhoDaPagina(caminho) {
  if (caminho === '/') return 0;
  if (caminho.startsWith('/conversas')) return 2;
  if (caminho === '/favoritos') return 3;
  if (/^\/(perfil|meus-anuncios)/.test(caminho)) return 4;
  return -1;
}

export default function useAtalhoAtivo() {
  return atalhoDaPagina(useLocation().pathname);
}
