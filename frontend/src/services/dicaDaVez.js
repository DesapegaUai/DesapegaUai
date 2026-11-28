// "Dica da vez": uma dica de segurança por dia, sempre sobre negociar com gente do bairro. Aparece no painel da
// página de Mensagens (computador), no alto da lista (celular) e na conversa nova.
const DICAS = [
  'combine a entrega em lugar público e de dia.',
  'confira o produto antes de pagar.',
  'vendendo? Confira no app do banco se o Pix caiu antes de entregar.',
  'não pague nada adiantado para "segurar" um produto.',
  'desconfie de preço bom demais e de pressa para fechar.',
  'indo buscar algo de valor, leve alguém junto.',
];

export const dicaDaVez = () => DICAS[Math.floor(Date.now() / 86_400_000) % DICAS.length];
