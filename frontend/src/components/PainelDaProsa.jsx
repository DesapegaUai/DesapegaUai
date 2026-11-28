import { Link } from 'react-router';
import Icone from './IconeMarketplace.jsx';
import AvatarDaConversa from './AvatarDaConversa.jsx';
import { Brilhos, CarinhaUai } from './CarinhaUai.jsx';
import { formatarPreco } from '../services/formatar.js';

// uma por dia, sempre sobre negociar com segurança
const DICAS = [
  'combine a entrega em lugar público e de dia.',
  'confira o produto antes de pagar.',
  'vendendo? Confira no app do banco se o Pix caiu antes de entregar.',
  'não pague nada adiantado para "segurar" um produto.',
  'desconfie de preço bom demais e de pressa para fechar.',
  'indo buscar algo de valor, leve alguém junto.',
];
const dicaDaVez = () => DICAS[Math.floor(Date.now() / 86_400_000) % DICAS.length];

function haQuanto(data) {
  const minutos = Math.max(0, Math.round((Date.now() - new Date(data).getTime()) / 60_000));
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`;
}

// os cartões mostram pessoas diferentes antes de repetir alguém (a mesma pessoa pode ter duas conversas)
function umaDeCadaPessoaPrimeiro(conversas) {
  const vistas = new Set();
  const primeiras = [];
  const repetidas = [];
  for (const conversa of conversas) {
    const pessoa = conversa.outro_usuario?.id ?? `conversa ${conversa.id}`;
    if (vistas.has(pessoa)) repetidas.push(conversa);
    else { vistas.add(pessoa); primeiras.push(conversa); }
  }
  return [...primeiras, ...repetidas];
}

function CartaoDaProsa({ conversa, resumo, esperando, atraso }) {
  const primeiroNome = conversa.nome.split(' ')[0];
  const ultima = conversa.mensagens.at(-1);
  return (
    <li className="prosa-cartao" style={{ '--atraso': `${atraso}s` }}>
      <div className="prosa-cartao-topo">
        <AvatarDaConversa conversa={conversa} />
        <div>
          <b>{conversa.nome}</b>
          <small>{conversa.vendendo ? 'quer comprar' : 'vendendo para você'}{ultima?.enviada_em ? ` · ${haQuanto(ultima.enviada_em)}` : ''}</small>
        </div>
      </div>
      <p className={`prosa-cartao-msg${ultima?.minha ? ' minha' : ''}`}>{resumo(conversa)}</p>
      <div className="prosa-cartao-produto">
        <span className="prosa-produto-foto" aria-hidden="true">
          {conversa.anuncio.foto ? <img src={conversa.anuncio.foto} alt="" loading="lazy" /> : <Icone nome="etiqueta" tamanho={18} cor="#4CA02B" />}
        </span>
        <span className="prosa-produto-nome">{conversa.anuncio.titulo}</span>
        <span className="etiqueta-preco">{formatarPreco(conversa.anuncio.preco)}</span>
      </div>
      <Link className="prosa-responder" to={`/conversas/${conversa.id}`}>
        <Icone nome={esperando ? 'responder' : 'mensagens'} tamanho={17} cor="currentColor" espessura={2} />
        {esperando ? `Responder ${primeiroNome}` : `Abrir conversa com ${primeiroNome}`}
      </Link>
    </li>
  );
}

/**
 * O lado direito da página de Mensagens quando nenhuma conversa está aberta (computador e tablet): a carinha
 * viva diz quantas pessoas esperam resposta, os cartões levam direto para a conversa, os números filtram a
 * lista e fica uma dica de segurança. esperando = conversas com mensagem nova (fora as arquivadas) e pessoas =
 * quantas pessoas diferentes são (a mesma pessoa pode conversar sobre dois anúncios).
 */
export default function PainelDaProsa({ nome, carregando, pessoas, esperando, recentes, contagem, resumo, onFiltrar }) {
  const cartoes = umaDeCadaPessoaPrimeiro(esperando.length > 0 ? esperando : recentes).slice(0, 2);
  const temConversas = recentes.length > 0 || contagem.arquivadas > 0;

  let frase;
  if (carregando) frase = 'Carregando suas conversas…';
  else if (pessoas > 0) frase = <><b>{pessoas} {pessoas === 1 ? 'pessoa' : 'pessoas'}</b> {pessoas === 1 ? 'está' : 'estão'} esperando sua resposta.</>;
  else if (temConversas) frase = 'Tudo respondido por aqui. Escolha uma conversa para continuar a prosa.';
  else frase = 'Aqui aparecem as suas prosas com a vizinhança.';

  return (
    <section className="conversa painel-prosa" aria-label="Resumo das suas conversas">
      <div className="prosa-saudacao">
        <div className="prosa-balao"><CarinhaUai viva /></div>
        <div className="prosa-saudacao-txt">
          <h2>{nome ? `Uai, ${nome}!` : 'Uai!'}</h2>
          <p aria-live="polite">{frase}</p>
        </div>
      </div>

      {!carregando && cartoes.length > 0 && (
        <>
          <h3 className="prosa-subtitulo"><Brilhos />{esperando.length > 0 ? 'Esperando você' : 'Últimas prosas'}</h3>
          <ul className={`prosa-cartoes${cartoes.length === 1 ? ' um-cartao' : ''}`}>
            {cartoes.map((c, i) => <CartaoDaProsa key={c.id} conversa={c} resumo={resumo} esperando={esperando.length > 0} atraso={i * 0.6} />)}
          </ul>
          {esperando.length > cartoes.length && (
            <button type="button" className="prosa-ver-todas" onClick={() => onFiltrar('nao-lidas')}>
              Ver as {esperando.length} conversas com mensagem nova
            </button>
          )}
        </>
      )}

      {!carregando && !temConversas && (
        <div className="prosa-vazia">
          <p>Achou algo que gostou? Abra o anúncio e toque em <b>Conversar</b> para começar uma prosa com quem vende.</p>
          <Link className="prosa-responder" to="/anuncios"><Icone nome="busca" tamanho={17} cor="currentColor" espessura={2} />Ver anúncios</Link>
        </div>
      )}

      <div className="prosa-rodape">
        {temConversas && (
          <div className="prosa-contas" role="group" aria-label="Mostrar na lista">
            <button type="button" onClick={() => onFiltrar('comprando')}><Icone nome="sacola" tamanho={17} cor="currentColor" />Comprando <b>{contagem.comprando}</b></button>
            <button type="button" onClick={() => onFiltrar('vendendo')}><Icone nome="etiqueta" tamanho={17} cor="currentColor" />Vendendo <b>{contagem.vendendo}</b></button>
            <button type="button" onClick={() => onFiltrar('arquivadas')}><Icone nome="arquivo" tamanho={17} cor="currentColor" />Arquivadas <b>{contagem.arquivadas}</b></button>
          </div>
        )}
        <p className="prosa-dica"><Icone nome="escudo" tamanho={20} cor="currentColor" /><span><b>Dica da vez:</b> {dicaDaVez()}</span></p>
      </div>
    </section>
  );
}
