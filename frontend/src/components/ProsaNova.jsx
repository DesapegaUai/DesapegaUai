import { useState } from 'react';
import Icone from './IconeMarketplace.jsx';
import { CarinhaUai } from './CarinhaUai.jsx';
import { dicaDaVez } from '../services/dicaDaVez.js';

/**
 * Conversa nova, ainda sem mensagem: a carinha viva convida para puxar prosa e dá ideias de primeira mensagem.
 * Tocar numa ideia manda na hora (como o "Ainda está disponível?" dos sites de anúncio). Embaixo, a dica do dia.
 */
export default function ProsaNova({ nome, ideias, onEscolher }) {
  const [enviando, setEnviando] = useState(false);

  async function escolher(ideia) {
    if (enviando) return;
    setEnviando(true);
    try {
      await onEscolher(ideia);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="prosa-nova">
      <span className="prosa-nova-balao" aria-hidden="true"><CarinhaUai viva /></span>
      <b>{nome ? `Puxe uma prosa com ${nome}!` : 'Puxe uma prosa!'}</b>
      {ideias.length > 0 && (
        <>
          <small>Toque numa ideia para mandar:</small>
          <div className="prosa-nova-ideias" role="group" aria-label="Ideias de primeira mensagem">
            {ideias.map((ideia) => (
              <button key={ideia} type="button" disabled={enviando} onClick={() => escolher(ideia)}>{ideia}</button>
            ))}
          </div>
        </>
      )}
      <p className="prosa-nova-dica"><Icone nome="escudo" tamanho={17} cor="currentColor" /><span><b>Dica da vez:</b> {dicaDaVez()}</span></p>
    </div>
  );
}
