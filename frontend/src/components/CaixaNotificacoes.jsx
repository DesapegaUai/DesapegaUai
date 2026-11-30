import { useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CarinhaUai } from './CarinhaUai.jsx';
import Icone from './IconeMarketplace.jsx';
import ContextoNotificacoes from './NotificacoesAnunciosContext.js';
import { urlDaApi } from '../services/api.js';
import '../styles/marketplace-notificacoes.css';

const RAIOS_DOS_AVISOS = [
  { valor: '', rotulo: 'Toda a Zona da Mata' },
  { valor: '5', rotulo: 'Até 5 km de mim' },
  { valor: '10', rotulo: 'Até 10 km de mim' },
  { valor: '25', rotulo: 'Até 25 km de mim' },
  { valor: '50', rotulo: 'Até 50 km de mim' },
];

function quando(data) {
  const minutos = Math.round((Date.now() - new Date(data).getTime()) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 24 * 60) return `há ${Math.round(minutos / 60)} h`;
  return new Date(data).toLocaleDateString('pt-BR');
}

/** Sininho do cabeçalho: abre a caixa de avisos (lista, ativar avisos e distância). */
// o ícone de cada tipo de aviso (quando o aviso não tem a foto do anúncio)
const ICONE_DO_AVISO = {
  nova_avaliacao: 'estrela', procura_atendida: 'busca', lista_compras: 'sacola', queda_preco: 'seta-baixo',
  anuncio_em_analise: 'alerta', anuncio_liberado: 'check', anuncio_removido: 'lixeira',
  novo_acesso: 'escudo', acesso_suspeito: 'alerta',
};

// para onde cada aviso leva; os de segurança abrem a lista de aparelhos no perfil
const destinoDoAviso = (aviso) => {
  if (aviso.anuncio_id) return `/anuncio/${aviso.anuncio_id}`;
  if (aviso.tipo === 'anuncio_removido') return '/meus-anuncios';
  if (aviso.tipo === 'novo_acesso' || aviso.tipo === 'acesso_suspeito') return '/perfil#aparelhos';
  return '/perfil';
};

export default function CaixaNotificacoes() {
  const n = useContext(ContextoNotificacoes);
  const [aberta, setAberta] = useState(false);
  const [topo, setTopo] = useState(null); // no celular a caixa abre na largura da tela, logo abaixo do sininho
  const [raioAberto, setRaioAberto] = useState(false); // a lista do "De onde"
  const caixaRef = useRef(null);
  const botaoRef = useRef(null);
  const raioBotaoRef = useRef(null);
  const id = useId();

  function alternar() {
    if (!aberta) setTopo(Math.round(botaoRef.current?.getBoundingClientRect().bottom ?? 64) + 8);
    setRaioAberto(false);
    setAberta((a) => !a);
  }

  function escolherRaio(valor) {
    n.mudarRaio(valor ? Number(valor) : null);
    setRaioAberto(false);
    raioBotaoRef.current?.focus();
  }

  // o Esc fecha primeiro a lista do "De onde" (e não a caixa toda)
  function teclaNoRaio(e) {
    if (e.key !== 'Escape' || !raioAberto) return;
    e.stopPropagation();
    setRaioAberto(false);
    raioBotaoRef.current?.focus();
  }

  useEffect(() => {
    if (!aberta) return undefined;
    const fora = (e) => {
      if (!caixaRef.current?.contains(e.target) && !botaoRef.current?.contains(e.target)) setAberta(false);
    };
    const tecla = (e) => {
      if (e.key === 'Escape') { setAberta(false); botaoRef.current?.focus(); }
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', tecla);
    };
  }, [aberta]);

  if (!n) return null;
  // a caixinha só mostra os avisos que a pessoa ainda não abriu: entrou num aviso, ele some daqui
  const pendentes = n.itens.filter((aviso) => !aviso.lida);
  const rotulo = n.naoLidas ? `Notificações: ${n.naoLidas} não lidas` : 'Notificações';
  const raioAtual = String(n.raioKm ?? '');
  const rotuloDoRaio = (RAIOS_DOS_AVISOS.find((r) => r.valor === raioAtual) ?? RAIOS_DOS_AVISOS[0]).rotulo;

  return (
    <div className="notif">
      <button type="button" ref={botaoRef} className="cab-icone notif-sino topo-atalho" title="Avisos" aria-label={rotulo} aria-expanded={aberta} aria-haspopup="dialog" onClick={alternar}>
        {/* a key muda a cada aviso que chega, então a animação de balançar recomeça */}
        <span key={n.toque} className={n.toque > 0 ? 'notif-sino-ic tocando' : 'notif-sino-ic'}>
          <Icone nome="sino" tamanho={24} cor="currentColor" espessura={1.7} />
        </span>
        {n.naoLidas > 0 && <span key={`qtd-${n.toque}`} className={n.toque > 0 ? 'notif-qtd chegou' : 'notif-qtd'} aria-hidden="true">{n.naoLidas > 9 ? '9+' : n.naoLidas}</span>}
        {/* o nome embaixo do ícone, no topo do computador (styles/topo-do-site.css) */}
        <span className="topo-nome" aria-hidden="true">Avisos</span>
      </button>

      {aberta && (
        <div className="notif-caixa" role="dialog" aria-label="Notificações" ref={caixaRef} style={topo ? { '--notif-topo': `${topo}px` } : undefined}>
          <div className="notif-topo">
            <span className="notif-titulo">
              <span className="notif-titulo-ic" aria-hidden="true"><Icone nome="sino" tamanho={19} cor="currentColor" espessura={1.9} /></span>
              <strong>Notificações</strong>
            </span>
            {n.naoLidas > 0 && <button type="button" className="notif-link" onClick={n.marcarLidas}>Limpar tudo</button>}
          </div>

          {!n.logado ? (
            <p className="notif-texto"><Link to="/entrar" onClick={() => setAberta(false)}>Entre na sua conta</Link> para receber avisos de anúncios novos, mensagens e avaliações.</p>
          ) : (
            <div className="notif-ativar">
              <div className="notif-ativar-linha">
                <span>
                  <b>Avisar anúncios novos</b>
                  <i>{n.ativadas ? 'Você recebe um aviso quando alguém publica.' : 'Receba um aviso assim que alguém publicar.'}</i>
                </span>
                <button type="button" role="switch" aria-checked={n.ativadas} className={`notif-chave${n.ativadas ? ' on' : ''}`} disabled={n.ocupado} onClick={() => (n.ativadas ? n.desativar() : n.ativar())}>
                  <span className="oculto">{n.ativadas ? 'Desativar avisos' : 'Ativar avisos'}</span>
                </button>
              </div>
              {n.ativadas && n.cidade && (
                <p className="notif-dica">Só anúncios de {n.bairro ? `${n.bairro.nome}, ` : ''}{n.cidade.nome}. Para mudar, abra Notificações no seu perfil.</p>
              )}
              {n.ativadas && !n.cidade && (
                <div className="notif-raio">
                  <span id={`${id}-de-onde`}>De onde</span>
                  {/* a nossa lista (a mesma ideia da caixa da cidade), no lugar da lista cinza do sistema */}
                  <div className={`notif-escolha${raioAberto ? ' aberta' : ''}`} onKeyDown={teclaNoRaio}>
                    <button type="button" ref={raioBotaoRef} className="notif-escolha-botao" aria-haspopup="listbox" aria-expanded={raioAberto} aria-labelledby={`${id}-de-onde ${id}-valor`} onClick={() => setRaioAberto((a) => !a)}>
                      <Icone nome="local" tamanho={15} cor="currentColor" espessura={2} />
                      <span id={`${id}-valor`}>{rotuloDoRaio}</span>
                      <Icone nome="seta-baixo" tamanho={15} cor="currentColor" espessura={2} />
                    </button>
                    {raioAberto && (
                      <div className="notif-escolha-lista" role="listbox" aria-label="De onde vêm os avisos de anúncios">
                        {RAIOS_DOS_AVISOS.map((r) => {
                          const on = r.valor === raioAtual;
                          return (
                            <button key={r.valor} type="button" role="option" aria-selected={on} className={on ? 'on' : undefined} onClick={() => escolherRaio(r.valor)}>
                              <span>{r.rotulo}</span>
                              {on && <span className="notif-marcado" aria-hidden="true"><Icone nome="check" tamanho={12} cor="currentColor" espessura={3} /></span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="notif-ativar-linha notif-ativar-outra">
                <span>
                  <b>Avisar mensagens novas</b>
                  <i>{n.mensagensAtivadas ? 'Aparece um aviso quando alguém te escreve.' : 'Você não recebe aviso quando alguém te escreve.'}</i>
                </span>
                <button type="button" role="switch" aria-checked={n.mensagensAtivadas} className={`notif-chave${n.mensagensAtivadas ? ' on' : ''}`} disabled={n.ocupado} onClick={() => n.avisarMensagens(!n.mensagensAtivadas)}>
                  <span className="oculto">{n.mensagensAtivadas ? 'Desativar avisos de mensagens' : 'Ativar avisos de mensagens'}</span>
                </button>
              </div>
              {n.ativadas && n.motivoSemPush && <p className="notif-dica">{n.motivoSemPush}</p>}
              {n.ativadas && !n.motivoSemPush && n.push && !n.push.configurado && <p className="notif-dica">Os avisos aparecem quando o site estiver aberto.</p>}
            </div>
          )}

          {n.logado && (
            <ul className="notif-lista">
              {pendentes.length === 0 && (
                <li className="notif-vazio">
                  <span className="notif-vazio-balao" aria-hidden="true"><CarinhaUai /></span>
                  <b>Nenhum aviso por enquanto.</b>
                  <small>Quando chegar algo, aparece aqui.</small>
                </li>
              )}
              {pendentes.map((aviso) => (
                <li key={aviso.id} className={aviso.lida ? undefined : 'nova'}>
                  <Link to={destinoDoAviso(aviso)} onClick={() => { n.marcarLida(aviso.id); setAberta(false); }}>
                    {aviso.foto
                      ? <img className="notif-foto" src={urlDaApi(aviso.foto)} alt="" loading="lazy" />
                      : <Icone nome={ICONE_DO_AVISO[aviso.tipo] ?? 'etiqueta'} tamanho={18} cor="#3E8B22" />}
                    <span>
                      <b>{aviso.titulo}</b>
                      <i>{aviso.texto}</i>
                      <small>{quando(aviso.criada_em)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
