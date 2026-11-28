import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icone from './IconeMarketplace.jsx';
import {
  RAIOS, TEXTO_DO_STATUS, ativarGps, atualizarAgora, definirRaio, desativarGps, motivoSemGps, useLocalizacao, usarLocalManual,
} from '../services/localizacao.js';
import { bairrosDaCidade, listarCidades, simplificar } from '../services/locais.js';
import '../styles/marketplace-cidade.css';

// o que aparece ao lado do nome do bairro, numa etiqueta discreta
function etiquetaDoBairro(bairro) {
  if (bairro.rural) return 'zona rural';
  if (bairro.distrito && bairro.distrito !== bairro.nome) return `distrito de ${bairro.distrito}`;
  return null;
}

// deixa o item escolhido no meio da lista que rola (sem rolar a página)
function centralizarEscolhido(lista) {
  const escolhido = lista?.querySelector('[aria-selected="true"]');
  if (escolhido) lista.scrollTop = escolhido.offsetTop - lista.clientHeight / 2 + escolhido.offsetHeight / 2;
}

const Marcado = () => (
  <span className="cc-marcado" aria-hidden="true"><Icone nome="check" tamanho={13} cor="currentColor" espessura={3} /></span>
);

/**
 * Menu do botão de localização: usar o GPS (com a permissão do navegador), escolher o raio e,
 * sem GPS, escolher a cidade e o bairro entre os 142 municípios da Zona da Mata mineira.
 * No visual novo (prévia de 28/11): o "Usar minha localização" escuro com o pino verde-limão, a distância num
 * trilho com a bolha verde-limão que desliza, a cidade escolhida em verde-limão com o ✓ e o bairro numa lista
 * nossa, com busca e a "zona rural" numa etiqueta (no lugar da lista cinza do sistema).
 */
export default function MenuCidade({ posicao, ancoraRef, onFechar }) {
  const local = useLocalizacao();
  const menuRef = useRef(null);
  const cidadesRef = useRef(null);
  const bairrosRef = useRef(null);
  const bairroBotaoRef = useRef(null);
  const buscaBairroRef = useRef(null);
  const [cidades, setCidades] = useState([]);
  const [bairros, setBairros] = useState([]);
  const [filtro, setFiltro] = useState('');
  const [filtroBairro, setFiltroBairro] = useState('');
  const [bairroAberto, setBairroAberto] = useState(false);
  const [raioLivre, setRaioLivre] = useState('');
  const [erro, setErro] = useState('');
  const id = useId();
  const semGps = motivoSemGps();
  const gpsLigado = local.modo === 'gps';

  useEffect(() => {
    listarCidades().then(setCidades).catch((falha) => setErro(falha.message));
  }, []);

  useEffect(() => {
    let ativo = true;
    if (local.cidade?.id) {
      bairrosDaCidade(local.cidade.id)
        .then((lista) => { if (ativo) setBairros(lista); })
        .catch(() => { if (ativo) setBairros([]); });
    }
    return () => { ativo = false; };
  }, [local.cidade?.id]);

  useEffect(() => {
    const clicouFora = (e) => {
      if (!menuRef.current?.contains(e.target) && !ancoraRef.current?.contains(e.target)) onFechar();
    };
    const tecla = (e) => {
      if (e.key === 'Escape') { onFechar(); ancoraRef.current?.focus(); }
    };
    // fecha só se a largura mudar (o celular virou): o teclado e a barra do navegador do celular mudam só a
    // altura, e fechar com eles fecharia o menu ao tocar na busca de cidade
    const larguraInicial = window.innerWidth;
    const mudouTamanho = () => { if (window.innerWidth !== larguraInicial) onFechar(); };
    document.addEventListener('mousedown', clicouFora);
    document.addEventListener('keydown', tecla);
    window.addEventListener('resize', mudouTamanho);
    return () => {
      document.removeEventListener('mousedown', clicouFora);
      document.removeEventListener('keydown', tecla);
      window.removeEventListener('resize', mudouTamanho);
    };
  }, [ancoraRef, onFechar]);

  // a cidade escolhida aparece no meio da lista quando a caixa abre (e quando a busca é apagada)
  useEffect(() => {
    if (!filtro) centralizarEscolhido(cidadesRef.current);
  }, [cidades, filtro]);

  // a lista de bairros abre já no bairro escolhido; no computador, o cursor vai para a busca de bairro
  useEffect(() => {
    if (!bairroAberto) return;
    centralizarEscolhido(bairrosRef.current);
    if (window.matchMedia?.('(hover: hover)').matches) buscaBairroRef.current?.focus();
  }, [bairroAberto]);

  const visiveis = useMemo(() => {
    const termo = simplificar(filtro);
    return termo ? cidades.filter((c) => simplificar(c.nome).includes(termo)) : cidades;
  }, [cidades, filtro]);

  const bairrosVisiveis = useMemo(() => {
    const termo = simplificar(filtroBairro);
    return termo ? bairros.filter((b) => simplificar(b.nome).includes(termo)) : bairros;
  }, [bairros, filtroBairro]);

  function escolherCidade(cidade) {
    setFiltro('');
    setBairroAberto(false);
    setFiltroBairro('');
    usarLocalManual({ id: cidade.id, nome: cidade.nome });
  }

  function escolherBairro(bairro) {
    usarLocalManual(local.cidade, bairro ? { id: bairro.id, nome: bairro.nome } : null);
    setBairroAberto(false);
    setFiltroBairro('');
    bairroBotaoRef.current?.focus();
  }

  // o Esc fecha primeiro a lista de bairros (e não a caixa toda)
  function teclaNoBairro(e) {
    if (e.key !== 'Escape' || !bairroAberto) return;
    e.stopPropagation();
    setBairroAberto(false);
    bairroBotaoRef.current?.focus();
  }

  function aplicarRaioLivre(e) {
    e.preventDefault();
    if (!definirRaio(raioLivre)) setErro('O raio precisa ser um número inteiro de 1 a 300 km.');
    else { setErro(''); setRaioLivre(''); }
  }

  const status = gpsLigado || ['negada', 'indisponivel', 'sem_suporte', 'inseguro', 'fora_da_area'].includes(local.status)
    ? TEXTO_DO_STATUS[local.status] : null;
  const indiceDoRaio = RAIOS.indexOf(local.raioKm);
  const bairroEscolhido = (b) => String(local.bairro?.id) === String(b.id);

  return createPortal(
    <div className="telas-marketplace">
      <div className="cidade-menu local-menu" role="dialog" aria-label="Localização da busca" ref={menuRef} style={{ ...posicao, '--topo': `${posicao.top}px` }}>
        <div className="cc-topo" aria-hidden="true">
          <span className="cc-topo-pino"><Icone nome="local" tamanho={19} cor="currentColor" espessura={2} /></span>
          <b>Onde você está?</b>
        </div>

        <section className="local-bloco" aria-labelledby="local-gps">
          <p className="cidade-titulo" id="local-gps">Perto de mim</p>
          {gpsLigado ? (
            <>
              <button type="button" className="cc-gps ligado" aria-label="Atualizar minha localização" aria-describedby={local.posicao ? `${id}-precisao` : undefined} onClick={atualizarAgora}>
                <span className="cc-gps-pino"><Icone nome="local" tamanho={20} cor="currentColor" espessura={2} /></span>
                <span className="cc-gps-txt">
                  <b>Atualizar minha localização</b>
                  {local.posicao && (
                    <small id={`${id}-precisao`}>Precisão de {local.posicao.precisao_m} m · medida às {new Date(local.posicao.capturada_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small>
                  )}
                </span>
              </button>
              <button type="button" className="cc-desligar" onClick={desativarGps}>
                <Icone nome="fechar" tamanho={14} cor="currentColor" espessura={2.2} />Desligar localização
              </button>
            </>
          ) : (
            <button type="button" className="cc-gps" aria-label="Usar minha localização" aria-describedby={`${id}-gps`} onClick={ativarGps} disabled={Boolean(semGps)}>
              <span className="cc-gps-pino"><Icone nome="local" tamanho={20} cor="currentColor" espessura={2} /></span>
              <span className="cc-gps-txt">
                <b>Usar minha localização</b>
                <small id={`${id}-gps`}>O navegador pede sua permissão</small>
              </span>
            </button>
          )}
          {status && <p className={`local-status ${local.status}`} role="status">{status}</p>}
        </section>

        <section className="local-bloco" aria-labelledby="local-raio">
          <p className="cidade-titulo" id="local-raio">Distância máxima</p>
          <div className={`cc-raios${indiceDoRaio < 0 ? ' outro' : ''}`} role="radiogroup" aria-labelledby="local-raio" style={{ '--i': Math.max(indiceDoRaio, 0) }}>
            <span className="cc-raios-bolha" aria-hidden="true" />
            {RAIOS.map((km) => (
              <button key={km} type="button" role="radio" aria-checked={local.raioKm === km} aria-label={`${km} km`} className={local.raioKm === km ? 'on' : undefined} onClick={() => definirRaio(km)}>
                {km}
              </button>
            ))}
            <span className="cc-km" aria-hidden="true">km</span>
          </div>
          <form className="cc-outro" onSubmit={aplicarRaioLivre} noValidate>
            <label className="cc-outro-campo" htmlFor="raio-livre">
              <span aria-hidden="true">Outro raio</span>
              <input id="raio-livre" aria-label="Outro raio (km)" type="number" inputMode="numeric" min="1" max="300" step="1" placeholder={indiceDoRaio >= 0 ? 'Ex.: 8' : String(local.raioKm)} value={raioLivre} onChange={(e) => setRaioLivre(e.target.value)} />
              <em aria-hidden="true">km</em>
            </label>
            <button type="submit" className="cc-usar">Usar</button>
          </form>
        </section>

        <section className="local-bloco" aria-labelledby="local-manual">
          <p className="cidade-titulo" id="local-manual">{gpsLigado ? 'Ou escolha um lugar' : 'Cidade e bairro'}</p>
          <label className="cc-busca" htmlFor="local-busca-cidade">
            <Icone nome="busca" tamanho={18} cor="currentColor" espessura={2} />
            <span className="oculto">Buscar cidade da Zona da Mata</span>
            <input id="local-busca-cidade" type="search" placeholder="Buscar cidade" value={filtro} onChange={(e) => setFiltro(e.target.value)} autoComplete="off" />
          </label>
          <div className="cc-cidades" role="listbox" aria-label="Cidades da Zona da Mata mineira" ref={cidadesRef}>
            {visiveis.map((c) => {
              const on = !gpsLigado && c.id === local.cidade?.id;
              return (
                <button type="button" role="option" aria-selected={on} className={on ? 'on' : undefined} key={c.id} onClick={() => escolherCidade(c)}>
                  <span className="cc-cidade-pino" aria-hidden="true"><Icone nome="local" tamanho={16} cor="currentColor" espessura={1.9} /></span>
                  <span className="cc-nome">{c.nome}</span>
                  {on && <Marcado />}
                </button>
              );
            })}
            {cidades.length > 0 && visiveis.length === 0 && <p className="local-ajuda">Nenhuma cidade da Zona da Mata com esse nome.</p>}
          </div>

          {!gpsLigado && bairros.length > 0 && (
            <div className={`cc-bairro${bairroAberto ? ' aberto' : ''}`} onKeyDown={teclaNoBairro}>
              <p className="cidade-titulo cc-bairro-titulo" id={`${id}-bairro`}>Bairro em {local.cidade.nome} <span>(opcional)</span></p>
              <button type="button" ref={bairroBotaoRef} className="cc-bairro-botao" aria-haspopup="listbox" aria-expanded={bairroAberto} aria-controls={bairroAberto ? `${id}-bairros` : undefined} aria-labelledby={`${id}-bairro ${id}-valor`} onClick={() => setBairroAberto((aberto) => !aberto)}>
                <span className="cc-bairro-valor" id={`${id}-valor`}>{local.bairro?.nome ?? 'Cidade toda (a partir do centro)'}</span>
                <Icone nome="seta-baixo" tamanho={18} cor="currentColor" espessura={2} />
              </button>
              {bairroAberto && (
                <div className="cc-bairro-lista" id={`${id}-bairros`}>
                  <label className="cc-busca pequena">
                    <Icone nome="busca" tamanho={16} cor="currentColor" espessura={2} />
                    <span className="oculto">Buscar bairro em {local.cidade.nome}</span>
                    <input ref={buscaBairroRef} type="search" placeholder="Buscar bairro" value={filtroBairro} onChange={(e) => setFiltroBairro(e.target.value)} autoComplete="off" />
                  </label>
                  <div className="cc-bairros" role="listbox" aria-label={`Bairros de ${local.cidade.nome}`} ref={bairrosRef}>
                    {!filtroBairro && (
                      <button type="button" role="option" aria-selected={!local.bairro} className={!local.bairro ? 'on' : undefined} onClick={() => escolherBairro(null)}>
                        <span className="cc-nome">Cidade toda <small>a partir do centro</small></span>
                        {!local.bairro && <Marcado />}
                      </button>
                    )}
                    {bairrosVisiveis.map((b) => {
                      const on = bairroEscolhido(b);
                      const etiqueta = etiquetaDoBairro(b);
                      return (
                        <button key={b.id} type="button" role="option" aria-selected={on} className={on ? 'on' : undefined} onClick={() => escolherBairro(b)}>
                          <span className="cc-nome">{b.nome}</span>
                          {etiqueta && <span className="cc-etiqueta">{etiqueta}</span>}
                          {on && <Marcado />}
                        </button>
                      );
                    })}
                    {bairrosVisiveis.length === 0 && <p className="local-ajuda">Nenhum bairro com esse nome.</p>}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
        {erro && <p className="local-status negada" role="alert">{erro}</p>}
      </div>
    </div>,
    document.body,
  );
}
