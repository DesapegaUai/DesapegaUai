import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import Icone from './IconeMarketplace.jsx';
import { CarinhaUai } from './CarinhaUai.jsx';
import useGaveta from '../hooks/useGaveta.js';
import { enviarFotoDeVerificacao, verificacaoDoAnuncio } from '../services/mercadoApi.js';
import '../styles/marketplace-verificacao.css';

// Verificação de posse (prévia de 29/11, parte 2, opção A). Quando a análise de risco vê sinal de golpe (a foto é
// igual à de outro anúncio, o preço está muito abaixo dos parecidos), o anúncio fica 'verificacao', fora do ar,
// até a pessoa mandar uma foto do produto ao lado de um papel com o código. A foto fica só com a equipe.

const PASSOS = ['Escreva o código num papel.', 'Fotografe o produto com o papel ao lado.', 'Envie a foto aqui.'];
const FORMATOS = ['image/jpeg', 'image/png', 'image/webp'];
const MAXIMO_BYTES = 10 * 1024 * 1024;

const diaEMes = (valor) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(new Date(valor));
// "uma das fotos é igual..." e "o preço está..." viram uma frase só
const motivoEmFrase = (motivos = []) => {
  if (!motivos.length) return 'o anúncio teve um sinal de risco';
  return motivos.length === 1 ? motivos[0] : `${motivos.slice(0, -1).join(', ')} e ${motivos.at(-1)}`;
};

/**
 * A janela: o código no "papel" preso no crachá verde-limão, o motivo, os 3 passos, "Tirar foto agora" (no celular
 * abre a câmera; no computador, o seletor de arquivo) e "Fazer depois". Mostra a foto escolhida antes de enviar, os
 * erros embaixo dela e, no fim, a carinha com "Foto recebida!".
 * anuncio: { id, titulo }. verificacao: a que veio na publicação (opcional; a janela busca a atual de qualquer
 * jeito, porque o código vencido é trocado ao abrir). onFechar deve ser estável (useCallback).
 * onConcluida(anuncio): o anúncio foi ao ar.
 */
export default function VerificacaoDePosse({ anuncio, verificacao: inicial = null, onFechar, onConcluida }) {
  const [verificacao, setVerificacao] = useState(inicial);
  const [carregou, setCarregou] = useState(false);
  const [erroAoCarregar, setErroAoCarregar] = useState('');
  const [foto, setFoto] = useState(null); // { arquivo, url }
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [noAr, setNoAr] = useState(false);
  const arquivoRef = useRef(null);
  const tirarRef = useRef(null);
  useGaveta(true, onFechar, tirarRef);

  const buscar = useCallback(() => verificacaoDoAnuncio(anuncio.id)
    .then((dados) => { setVerificacao(dados.verificacao); setErroAoCarregar(''); })
    .catch((falha) => setErroAoCarregar(falha.message))
    .finally(() => setCarregou(true)), [anuncio.id]);
  useEffect(() => { buscar(); }, [buscar]);

  // a prévia da foto escolhida sai da memória ao trocar ou fechar
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);

  function escolher(evento) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;
    if (!FORMATOS.includes(arquivo.type)) return setErro('Use uma foto JPG, PNG ou WebP.');
    if (arquivo.size > MAXIMO_BYTES) return setErro('A foto pode ter até 10 MB.');
    setErro('');
    setFoto({ arquivo, url: URL.createObjectURL(arquivo) });
  }

  async function enviar() {
    if (!foto || enviando) return;
    setEnviando(true);
    setErro('');
    try {
      const publicado = await enviarFotoDeVerificacao(anuncio.id, foto.arquivo);
      setNoAr(true);
      onConcluida?.(publicado);
    } catch (falha) {
      if (falha.codigo === 'CODIGO_VENCIDO') {
        // o código venceu: a foto mostra o código velho. Busca o novo e pede outra foto.
        setFoto(null);
        await buscar();
        setErro('O código venceu e trocamos por um novo. Escreva o código novo no papel e tire outra foto.');
      } else {
        setErro(falha.message);
      }
    } finally {
      setEnviando(false);
    }
  }

  const titulo = noAr ? 'Foto recebida!' : 'Falta 1 passo para o seu anúncio ir ao ar';
  let conteudo;
  if (noAr) {
    conteudo = (
      <div className="vp-corpo vp-pronto">
        <span className="vp-balao" aria-hidden="true"><CarinhaUai viva /></span>
        <h2 id="vp-titulo">{titulo}</h2>
        <p className="vp-sub">Seu anúncio está no ar. A foto de verificação fica guardada só para a equipe.</p>
        <div className="vp-botoes">
          <Link className="vp-escuro" to={`/anuncio/${anuncio.id}`} onClick={onFechar}>
            <span className="vp-bola" aria-hidden="true"><Icone nome="olho" tamanho={17} cor="currentColor" espessura={1.9} /></span>Ver meu anúncio
          </Link>
          <button type="button" className="vp-claro" onClick={onFechar} ref={tirarRef}>Fechar</button>
        </div>
      </div>
    );
  } else if (!verificacao) {
    conteudo = (
      <div className="vp-corpo">
        <h2 id="vp-titulo">{carregou ? 'Nada para verificar' : 'Carregando…'}</h2>
        <p className="vp-sub" role="status">
          {!carregou ? 'Buscando o código do anúncio.' : erroAoCarregar || 'Este anúncio não está esperando verificação.'}
        </p>
        <div className="vp-botoes"><button type="button" className="vp-claro" onClick={onFechar} ref={tirarRef}>Fechar</button></div>
      </div>
    );
  } else {
    conteudo = (
      <>
        <div className="vp-topo">
          <span className="vp-tag"><Icone nome="relogio" tamanho={14} cor="currentColor" espessura={2} />Aguardando verificação</span>
          <h2 id="vp-titulo">{titulo}</h2>
          {anuncio.titulo && <p className="vp-anuncio">{anuncio.titulo}</p>}
          <div className="vp-papel">
            <small>Seu código</small>
            <b>{verificacao.codigo}</b>
          </div>
        </div>
        <div className="vp-corpo">
          <p className="vp-motivo">
            <Icone nome="alerta" tamanho={16} cor="currentColor" espessura={2} />
            <span><b>Por que pedimos:</b> {motivoEmFrase(verificacao.motivos)}.</span>
          </p>
          <ol className="vp-passos">
            {PASSOS.map((passo, i) => <li key={passo}><span className="vp-pn" aria-hidden="true">{i + 1}</span>{passo}</li>)}
          </ol>
          <p className="vp-nota">
            <Icone nome="cadeado" tamanho={15} cor="currentColor" espessura={1.9} />
            O código vale até {diaEMes(verificacao.expira_em)}. Só a equipe vê essa foto: ela não aparece no anúncio.
          </p>

          {foto && (
            <figure className="vp-foto">
              <img src={foto.url} alt="A foto que você escolheu para a verificação" />
              <figcaption>Confira se o código <b>{verificacao.codigo}</b> aparece na foto, ao lado do produto.</figcaption>
            </figure>
          )}
          {erro && <p className="vp-erro" role="alert"><Icone nome="alerta" tamanho={16} cor="currentColor" espessura={2} />{erro}</p>}

          {/* no celular, capture abre a câmera; no computador o navegador ignora e abre o seletor de arquivo */}
          <input ref={arquivoRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="oculto" tabIndex={-1} aria-hidden="true" onChange={escolher} />
          <div className="vp-botoes">
            {foto ? (
              <>
                <button type="button" className="vp-escuro" onClick={enviar} disabled={enviando} ref={tirarRef}>
                  <span className="vp-bola" aria-hidden="true"><Icone nome="upload" tamanho={18} cor="currentColor" espessura={1.9} /></span>{enviando ? 'Enviando…' : 'Enviar foto'}
                </button>
                <button type="button" className="vp-claro" onClick={() => arquivoRef.current?.click()} disabled={enviando}>Trocar foto</button>
              </>
            ) : (
              <>
                <button type="button" className="vp-escuro" onClick={() => arquivoRef.current?.click()} ref={tirarRef}>
                  <span className="vp-bola" aria-hidden="true"><Icone nome="camera" tamanho={18} cor="currentColor" espessura={1.9} /></span>Tirar foto agora
                </button>
                <button type="button" className="vp-claro" onClick={onFechar}>Fazer depois</button>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  return createPortal(
    <div className="telas-marketplace">
      <div className="vp-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget && !enviando) onFechar(); }}>
        <div className="vp-janela" role="dialog" aria-modal="true" aria-labelledby="vp-titulo">{conteudo}</div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * O aviso no cartão de Meus anúncios (status 'verificacao'): a faixa amarela com o código e o botão escuro
 * "Enviar foto de verificação", que abre a janela. onConcluida(anuncio) recarrega a lista.
 */
export function AvisoDeVerificacao({ anuncio, onConcluida, onAviso }) {
  const [verificacao, setVerificacao] = useState(null);
  const [aberta, setAberta] = useState(false);
  // a lista só recarrega quando a janela fecha: recarregar antes tirava este cartão (o anúncio virou 'ativo') e a
  // janela sumia sem mostrar o "Foto recebida!"
  const publicadoRef = useRef(null);
  const avisosRef = useRef({ onConcluida, onAviso });
  useEffect(() => { avisosRef.current = { onConcluida, onAviso }; });
  const fechar = useCallback(() => {
    setAberta(false);
    const publicado = publicadoRef.current;
    if (!publicado) return;
    publicadoRef.current = null;
    avisosRef.current.onAviso?.({ tipo: 'sucesso', titulo: 'Foto recebida', texto: 'Seu anúncio está no ar.' });
    avisosRef.current.onConcluida?.(publicado);
  }, []);

  useEffect(() => {
    let ativo = true;
    verificacaoDoAnuncio(anuncio.id).then((dados) => { if (ativo) setVerificacao(dados.verificacao); }).catch(() => {});
    return () => { ativo = false; };
  }, [anuncio.id]);

  function concluida(publicado) {
    publicadoRef.current = publicado;
  }

  return (
    <>
      <p className="vp-aviso" role="note">
        <Icone nome="camera" tamanho={16} cor="currentColor" espessura={1.9} />
        <span>
          {verificacao
            ? <>Fotografe o produto com o código <b>{verificacao.codigo}</b> escrito num papel ao lado. Vale até {diaEMes(verificacao.expira_em)}.</>
            : 'Falta a foto de verificação para o anúncio ir ao ar.'}
        </span>
      </p>
      <button type="button" className="vp-escuro vp-enviar" onClick={() => setAberta(true)}>
        <span className="vp-bola" aria-hidden="true"><Icone nome="camera" tamanho={17} cor="currentColor" espessura={1.9} /></span>Enviar foto de verificação
      </button>
      {aberta && <VerificacaoDePosse anuncio={anuncio} verificacao={verificacao} onFechar={fechar} onConcluida={concluida} />}
    </>
  );
}
