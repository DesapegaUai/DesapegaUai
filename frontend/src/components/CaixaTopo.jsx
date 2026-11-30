import Icone from './IconeMarketplace.jsx';
import { Brilhos } from './CarinhaUai.jsx';
import '../styles/caixa.css';

/**
 * O topo das caixas que abrem por cima, no crachá verde-limão (prévia de 29/11, opção A): a etiqueta escura,
 * o título (com o id que a janela usa no aria-labelledby), o subtítulo, os brilhos do Uai e o fechar.
 * `fecharRef` recebe o foco quando a janela abre (useGaveta); sem `onFechar`, não há o X.
 */
export default function CaixaTopo({ id, titulo, etiqueta, icone, sub, idSub, onFechar, fecharRef, rotuloFechar = 'Fechar', fecharDesligado = false }) {
  return (
    <div className="caixa-topo">
      {etiqueta && (
        <span className="caixa-tag">
          {icone && <Icone nome={icone} tamanho={14} cor="currentColor" espessura={2.2} />}
          <span className="caixa-tag-txt">{etiqueta}</span>
        </span>
      )}
      <h2 id={id} className="caixa-titulo">{titulo}</h2>
      {sub && <p id={idSub} className="caixa-sub">{sub}</p>}
      <span className="caixa-brilho" aria-hidden="true"><Brilhos /></span>
      {onFechar && (
        <button type="button" className="caixa-fechar" aria-label={rotuloFechar} onClick={onFechar} ref={fecharRef} disabled={fecharDesligado}>
          <Icone nome="fechar" tamanho={20} cor="currentColor" espessura={2} />
        </button>
      )}
    </div>
  );
}
