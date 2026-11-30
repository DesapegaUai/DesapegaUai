// Opções e textos dos anúncios da conta. Os anúncios vêm da API (GET /meus-anuncios) e é ela que
// valida tudo; a conferência daqui só avisa antes de enviar.

export const LIMITES = { fotos: 8, bytesFoto: 8 * 1024 * 1024, titulo: 80, descricao: 1000, descricaoMinima: 10 };
export const CONDICOES = ['Novo', 'Seminovo', 'Usado'];
export const ENTREGAS = {
  retirada: { titulo: 'Retirada em mãos', descricao: 'O comprador retira o produto no local.' },
  combinar: { titulo: 'Combinar com o vendedor', descricao: 'Combine a entrega diretamente com o comprador.' },
};
// Como levar o item: evita a pergunta "cabe num carro de app?" no chat
export const TRANSPORTES = {
  mochila: { titulo: 'Cabe na mochila', descricao: 'Dá para levar a pé ou de ônibus.', icone: 'sacola' },
  carro: { titulo: 'Cabe em carro de app', descricao: 'Vai no porta-malas ou no banco.', icone: 'veiculos' },
  carreto: { titulo: 'Precisa de carreto', descricao: 'Item grande: combine o frete.', icone: 'caminhao' },
};
// A entrega e o "como levar" aceitam mais de uma opção. A API manda e recebe o texto separado por vírgula
// ("retirada,combinar"); nas telas ele vira lista.
export const lerVarias = (texto) => (Array.isArray(texto) ? texto : String(texto ?? '').split(',').filter(Boolean));
export const titulosDe = (opcoes, escolhidas) => lerVarias(escolhidas).map((valor) => opcoes[valor]?.titulo).filter(Boolean);
// marca ou desmarca uma opção, mantendo a ordem em que elas aparecem na tela
export const alternarOpcao = (opcoes, escolhidas, valor) => Object.keys(opcoes).filter((opcao) => (opcao === valor ? !escolhidas.includes(opcao) : escolhidas.includes(opcao)));
export const ROTULO_STATUS = { ativo: 'Disponível', reservado: 'Reservado', rascunho: 'Rascunho', vendido: 'Vendido', em_analise: 'Em análise', verificacao: 'Aguardando verificação' };
// aparece na busca e no perfil público: disponível ou reservado
export const estaVisivel = (anuncio) => anuncio.status === 'ativo' || anuncio.status === 'reservado';

/** Regras de preenchimento (as mesmas da API), para avisar antes de enviar. Devolve { campo: 'mensagem' }. */
export function validarAnuncio(a) {
  const erros = {};
  const titulo = (a.titulo ?? '').trim();
  if (!a.fotos?.length) erros.fotos = 'Adicione pelo menos 1 foto.';
  if (titulo.length < 3) erros.titulo = 'O título precisa ter de 3 a 80 caracteres.';
  if (!a.categoria) erros.categoria = 'Escolha uma categoria.';
  if (a.categoria !== 'servicos' && !a.condicao) erros.condicao = 'Escolha a condição do produto.';
  if (a.categoria !== 'servicos' && !a.transporte?.length) erros.transporte = 'Escolha pelo menos uma forma de levar o item.';
  if (!(Number(a.preco) > 0)) erros.preco = 'Informe um preço maior que zero.';
  // a descrição é obrigatória ao publicar (no rascunho, não): pelo menos 10 letras
  if ((a.descricao ?? '').trim().length < LIMITES.descricaoMinima) erros.descricao = `A descrição precisa ter pelo menos ${LIMITES.descricaoMinima} letras.`;
  if (!a.cidadeId) erros.cidade = 'Escolha a cidade.';
  if (!a.bairroId) erros.bairro = 'Escolha o bairro.';
  if (!a.entrega?.length) erros.entrega = 'Escolha pelo menos uma forma de entrega.';
  return erros;
}

// nomes dos campos que a API devolve em campos_faltando
const NOMES_DA_API = {
  fotos: 'fotos', titulo: 'título', categoria_id: 'categoria', condicao: 'condição',
  preco: 'preço', bairro_id: 'bairro', forma_entrega: 'entrega', descricao: 'descrição',
};
export const nomesDosCampos = (campos = []) => campos.map((c) => NOMES_DA_API[c] ?? c);
