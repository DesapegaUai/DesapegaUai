import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import CaixaTopo from './CaixaTopo.jsx';
import Icone from './IconeMarketplace.jsx';
import { api } from '../services/api.js';
import '../styles/marketplace-acoes.css';

const dataEHora = (valor) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(valor));

function ultimoUso(valor) {
  const minutos = Math.floor((Date.now() - new Date(valor).getTime()) / 60000);
  if (minutos < 2) return 'em uso agora';
  if (minutos < 60) return `usado há ${minutos} min`;
  return `usado em ${dataEHora(valor)}`;
}

/**
 * Segurança da conta (Perfil): os aparelhos conectados agora, com "Encerrar" em cada um e "Encerrar os
 * outros". Encerrado, o login daquele aparelho para de valer na hora (até uma cópia do cookie) e o chat
 * dele cai. Faz tempo que entrou? O servidor pede o Google de novo antes (ConfirmarIdentidade).
 */
export default function AparelhosConectados({ onFechar, onAviso }) {
  const [sessoes, setSessoes] = useState(null); // null = carregando
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(null); // id do aparelho sendo encerrado, ou 'outros'
  const fecharRef = useRef(null);

  const carregar = useCallback(() => api.get('/auth/sessoes')
    .then((dados) => { setSessoes(dados.sessoes); setErro(''); })
    .catch((falha) => setErro(falha.message)), []);
  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    fecharRef.current?.focus();
    const aoTeclar = (evento) => { if (evento.key === 'Escape' && !document.querySelector('.confirmar-identidade')) onFechar(); };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [onFechar]);

  async function encerrar(sessao) {
    setOcupado(sessao.id);
    setErro('');
    try {
      await api.delete(`/auth/sessoes/${sessao.id}`);
      onAviso({ tipo: 'sucesso', titulo: 'Aparelho desconectado', texto: `${sessao.aparelho} saiu da sua conta.` });
      await carregar();
    } catch (falha) {
      if (falha.codigo !== 'CONFIRMACAO_CANCELADA') setErro(falha.message);
    } finally {
      setOcupado(null);
    }
  }

  async function encerrarOutros() {
    setOcupado('outros');
    setErro('');
    try {
      const { encerradas } = await api.delete('/auth/sessoes');
      onAviso({ tipo: 'sucesso', titulo: encerradas === 1 ? '1 aparelho desconectado' : `${encerradas} aparelhos desconectados`, texto: 'Só este aparelho continua conectado.' });
      await carregar();
    } catch (falha) {
      if (falha.codigo !== 'CONFIRMACAO_CANCELADA') setErro(falha.message);
    } finally {
      setOcupado(null);
    }
  }

  const outros = (sessoes ?? []).filter((s) => !s.atual);

  return createPortal(
    <div className="telas-marketplace">
      <div className="caixa-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget && !ocupado) onFechar(); }}>
        <div className="caixa-janela aparelhos" role="dialog" aria-modal="true" aria-labelledby="aparelhos-titulo" aria-describedby="aparelhos-texto">
          <CaixaTopo
            id="aparelhos-titulo"
            titulo="Segurança da conta"
            etiqueta="Segurança"
            icone="escudo"
            idSub="aparelhos-texto"
            sub="Estes são os aparelhos conectados na sua conta. Se não reconhecer algum, encerre: o login dele para de valer na hora."
          />
          <div className="caixa-corpo" style={{ paddingTop: 8 }}>
          {sessoes === null && !erro && <p className="aparelhos-carregando">Carregando aparelhos…</p>}
          {sessoes && (
            <ul className="aparelhos-lista" aria-label="Aparelhos conectados">
              {sessoes.map((s) => (
                <li key={s.id}>
                  <span className="ap-ic" aria-hidden="true"><Icone nome="eletronicos" tamanho={20} cor="currentColor" espessura={1.8} /></span>
                  <span className="ap-tx">
                    <b>{s.aparelho}</b>
                    <small>{s.atual ? 'Este aparelho' : ultimoUso(s.ultimo_uso)} · entrou em {dataEHora(s.criada_em)}</small>
                  </span>
                  {s.atual
                    ? <span className="ap-atual">Você está aqui</span>
                    : (
                      <button type="button" className="caixa-btn pequeno" disabled={Boolean(ocupado)} onClick={() => encerrar(s)} aria-label={`Encerrar ${s.aparelho}`}>
                        {ocupado === s.id ? 'Encerrando…' : 'Encerrar'}
                      </button>
                    )}
                </li>
              ))}
            </ul>
          )}
          <p className="caixa-nota">Quando um aparelho novo entra, você recebe um aviso no sininho.</p>
          {erro && <p className="caixa-erro" role="alert">{erro}</p>}
          <div className="caixa-botoes">
            <button ref={fecharRef} type="button" className="caixa-btn" disabled={ocupado === 'outros'} onClick={onFechar}>Fechar</button>
            {outros.length > 0 && (
              <button type="button" className="caixa-btn perigo" disabled={Boolean(ocupado)} onClick={encerrarOutros}>
                <span className="caixa-bola" aria-hidden="true"><Icone nome="fechar" tamanho={18} cor="currentColor" espessura={2.2} /></span>
                {ocupado === 'outros' ? 'Encerrando…' : 'Encerrar os outros aparelhos'}
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
