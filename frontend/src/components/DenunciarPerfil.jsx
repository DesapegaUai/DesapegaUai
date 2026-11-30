import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import CaixaTopo from './CaixaTopo.jsx';
import Icone from './IconeMarketplace.jsx';
import Toast from './Toast.jsx';
import useGaveta from '../hooks/useGaveta.js';
import { denunciarPerfil, minhaDenunciaDoPerfil } from '../services/mercadoApi.js';
import { useSessao } from '../services/sessao.js';
import '../styles/marketplace-denuncia.css';
import '../styles/marketplace-denuncia-perfil.css';

// Os valores são os que o servidor aceita em POST /api/usuarios/:id/denuncia
const MOTIVOS = [
  { valor: 'perfil_falso', rotulo: 'Perfil falso', dica: 'Está se passando por outra pessoa ou empresa.' },
  { valor: 'foto_de_outro', rotulo: 'Foto de outra pessoa', dica: 'A foto do perfil é de alguém que não é ela.' },
  { valor: 'golpe', rotulo: 'Tentativa de golpe', dica: 'Pediu pagamento adiantado, mandou link ou comprovante falso.' },
  { valor: 'suspeito', rotulo: 'Comportamento suspeito', dica: 'Algo não parece certo: troca de nome, some e volta, insiste demais.' },
  { valor: 'outro', rotulo: 'Outro motivo', dica: 'Conte o que aconteceu no campo abaixo.' },
];
const MAX_DESCRICAO = 500;

/**
 * Denunciar perfil no crachá do perfil público (prévia de 29/11, parte 3, opção A): a etiqueta "Denunciar" do chat
 * no canto de cima do crachá (no celular, só a bolinha com a bandeira) e a janela com os motivos. Sem login, leva
 * para a tela de entrar. Cada pessoa denuncia um perfil uma vez; depois a etiqueta vira "Denunciado", cinza, com o
 * ✓. Quem foi denunciado não fica sabendo. Não mostrar no próprio perfil (quem usa decide: {!souEu && ...}).
 * pessoa: { id, nome }.
 */
export default function DenunciarPerfil({ pessoa }) {
  const { usuario } = useSessao();
  const navegar = useNavigate();
  const [aberta, setAberta] = useState(false);
  const [feita, setFeita] = useState(null); // a denúncia já enviada neste perfil, se houver
  const [motivo, setMotivo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [toast, setToast] = useState(null);
  const fecharRef = useRef(null);
  const primeiroNome = pessoa.nome.split(' ')[0];
  const logadoId = usuario?.id ?? null;

  // ao abrir o perfil (logado), descobre se já denunciou
  useEffect(() => {
    if (!logadoId) return undefined;
    let ativo = true;
    minhaDenunciaDoPerfil(pessoa.id)
      .then(({ denuncia }) => { if (ativo) setFeita(denuncia); })
      .catch(() => {});
    return () => { ativo = false; };
  }, [pessoa.id, logadoId]);

  const fechar = useCallback(() => setAberta(false), []);
  useGaveta(aberta, fechar, fecharRef);

  function abrir() {
    if (!logadoId) { navegar('/entrar'); return; }
    setErro('');
    setAberta(true);
  }

  const precisaDescrever = motivo === 'outro';
  const podeEnviar = Boolean(motivo) && (!precisaDescrever || descricao.trim().length > 0) && !enviando;

  async function enviar(e) {
    e.preventDefault();
    if (!podeEnviar) return;
    setEnviando(true);
    setErro('');
    try {
      const { denuncia } = await denunciarPerfil(pessoa.id, { motivo, descricao: descricao.trim() || undefined });
      setFeita(denuncia);
      setAberta(false);
      setToast({ tipo: 'sucesso', titulo: 'Denúncia enviada', texto: 'Obrigado por avisar. A equipe do DesapegaUai vai analisar.', chave: Date.now() });
    } catch (falha) {
      // já tinha denunciado (em outra aba, por exemplo): mostra a denúncia que existe
      if (falha.status === 409) minhaDenunciaDoPerfil(pessoa.id).then(({ denuncia }) => setFeita(denuncia)).catch(() => {});
      setErro(falha.message);
    } finally {
      setEnviando(false);
    }
  }

  const motivoFeito = feita && MOTIVOS.find((m) => m.valor === feita.motivo);

  return (
    <>
      <Toast aviso={toast} onFechar={() => setToast(null)} />
      <button
        type="button"
        className={`pub-denunciar${feita ? ' feita' : ''}`}
        aria-label={feita ? `Denunciado: você já denunciou ${primeiroNome}` : `Denunciar ${primeiroNome}`}
        aria-haspopup="dialog"
        title={feita ? 'Denúncia enviada' : 'Denunciar perfil'}
        onClick={abrir}
      >
        <span className="pub-denunciar-ic" aria-hidden="true">
          <Icone nome={feita ? 'check' : 'bandeira'} tamanho={19} cor="currentColor" espessura={feita ? 2.4 : 1.9} />
        </span>
        <span className="pub-denunciar-nome" aria-hidden="true">{feita ? 'Denunciado' : 'Denunciar'}</span>
      </button>

      {aberta && createPortal(
        <div className="telas-marketplace">
          <div className="denuncia-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
            <form className="denuncia-janela" role="dialog" aria-modal="true" aria-labelledby="den-perfil-titulo" onSubmit={enviar}>
              <CaixaTopo
                id="den-perfil-titulo"
                titulo={feita ? 'Denúncia enviada' : `Denunciar ${primeiroNome}`}
                etiqueta="Denúncia"
                icone={feita ? 'check' : 'bandeira'}
                sub={feita ? null : `O que há de errado com este perfil? ${primeiroNome} não fica sabendo que foi você.`}
                onFechar={fechar}
                fecharRef={fecharRef}
              />

              {feita ? (
                <div className="denuncia-corpo">
                  <p className="denuncia-texto">
                    Você já denunciou este perfil{motivoFeito ? ` (${motivoFeito.rotulo.toLowerCase()})` : ''}. A equipe do DesapegaUai vai
                    analisar, e {primeiroNome} não fica sabendo que foi você.
                  </p>
                  <div className="denuncia-botoes">
                    <button type="button" className="denuncia-btn principal" onClick={fechar}>
                      <span className="caixa-bola" aria-hidden="true"><Icone nome="check" tamanho={18} cor="currentColor" espessura={2.2} /></span>
                      Entendi
                    </button>
                  </div>
                </div>
              ) : (
                <div className="denuncia-corpo">

                  <fieldset className="denuncia-motivos" style={{ marginTop: 0 }}>
                    <legend className="oculto">Motivo da denúncia</legend>
                    {MOTIVOS.map((m) => (
                      <label key={m.valor} className={`denuncia-motivo${motivo === m.valor ? ' on' : ''}`}>
                        <input type="radio" name="motivo-perfil" value={m.valor} checked={motivo === m.valor} onChange={() => { setMotivo(m.valor); setErro(''); }} />
                        <span>
                          <b>{m.rotulo}</b>
                          <i>{m.dica}</i>
                        </span>
                      </label>
                    ))}
                  </fieldset>

                  <label className="denuncia-campo">
                    <span>{precisaDescrever ? 'Conte o que aconteceu' : 'Quer contar mais? (opcional)'}</span>
                    <textarea
                      rows={3}
                      maxLength={MAX_DESCRICAO}
                      value={descricao}
                      required={precisaDescrever}
                      placeholder="Ex.: usa a foto e o nome de uma loja de Viçosa."
                      onChange={(e) => setDescricao(e.target.value)}
                    />
                    <small>{descricao.length}/{MAX_DESCRICAO}</small>
                  </label>

                  {erro && <p className="denuncia-erro" role="alert">{erro}</p>}

                  <div className="denuncia-botoes">
                    <button type="button" className="denuncia-btn" onClick={fechar}>Cancelar</button>
                    <button type="submit" className="denuncia-btn perigo" disabled={!podeEnviar}>
                      <span className="caixa-bola" aria-hidden="true"><Icone nome="bandeira" tamanho={18} cor="currentColor" espessura={2} /></span>
                      {enviando ? 'Enviando…' : 'Enviar denúncia'}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
