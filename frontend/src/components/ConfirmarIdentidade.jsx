import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, registrarConfirmacao } from '../services/api.js';
import { GOOGLE_CLIENT_ID, carregarGoogle, iniciarGoogle, receberCredencialCom } from '../services/google.js';
import '../styles/marketplace-acoes.css';

/**
 * "Confirme que é você": abre quando o servidor pede (403 CONFIRMACAO_NECESSARIA) para excluir a conta,
 * trocar o telefone ou encerrar aparelhos, e a pessoa já entrou há mais de 10 minutos. Ela entra com o
 * Google de novo (a mesma conta) e o pedido que estava esperando é repetido sozinho (services/api.js).
 * Quem pegou o cookie de outra pessoa não tem o Google dela, então para aqui.
 */
export default function ConfirmarIdentidade() {
  const [aberta, setAberta] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const promessa = useRef(null); // pedidos ao mesmo tempo esperam a mesma confirmação
  const resolver = useRef(null);
  const espacoRef = useRef(null);
  const cancelarRef = useRef(null);

  useEffect(() => registrarConfirmacao(() => {
    if (!promessa.current) {
      promessa.current = new Promise((resolve) => { resolver.current = resolve; });
      setErro('');
      setEnviando(false);
      setAberta(true);
    }
    return promessa.current;
  }), []);

  function concluir(confirmou) {
    resolver.current?.(confirmou);
    resolver.current = null;
    promessa.current = null;
    setAberta(false);
    setEnviando(false);
  }

  async function confirmar(corpo) {
    setErro('');
    setEnviando(true);
    try {
      await api.post('/auth/confirmar', corpo);
      concluir(true);
    } catch (falha) {
      setErro(falha.message);
      setEnviando(false);
    }
  }

  const receberDoGoogle = useEffectEvent((resposta) => confirmar({ credential: resposta.credential }));
  const cancelar = useEffectEvent(() => concluir(false));

  // o botão do próprio Google (só ele devolve a credencial que o servidor confere)
  useEffect(() => {
    if (!aberta || !GOOGLE_CLIENT_ID) return undefined;
    let cancelado = false;
    let pararDeReceber;
    carregarGoogle()
      .then(() => {
        if (cancelado || !espacoRef.current) return;
        iniciarGoogle();
        pararDeReceber = receberCredencialCom((resposta) => receberDoGoogle(resposta));
        window.google.accounts.id.renderButton(espacoRef.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'center', locale: 'pt-BR',
          width: Math.min(Math.floor(espacoRef.current.getBoundingClientRect().width) || 320, 400),
        });
      })
      .catch((falha) => { if (!cancelado) setErro(falha.message); });
    return () => {
      cancelado = true;
      pararDeReceber?.();
    };
  }, [aberta]);

  useEffect(() => {
    if (!aberta) return undefined;
    cancelarRef.current?.focus();
    const aoTeclar = (evento) => { if (evento.key === 'Escape') cancelar(); };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberta]);

  if (!aberta) return null;
  return createPortal(
    <div className="telas-marketplace">
      <div className="acoes-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget && !enviando) concluir(false); }}>
        <div className="acoes-dialogo confirmar-identidade" role="dialog" aria-modal="true" aria-labelledby="confirmar-titulo" aria-describedby="confirmar-texto">
          <h2 id="confirmar-titulo">Confirme que é você</h2>
          <p id="confirmar-texto">
            Para sua segurança, entre com o Google de novo antes de continuar. Use a <b>mesma conta Google</b> com que você entra no DesapegaUai.
          </p>
          {GOOGLE_CLIENT_ID && <div ref={espacoRef} className="confirmar-google" aria-busy={enviando} />}
          {import.meta.env.DEV && (
            // só no npm run dev: as contas de exemplo (Diego, Larissa, Usuário Teste) não têm Google
            <button type="button" className="acoes-btn" disabled={enviando} onClick={() => confirmar({ teste: true })}>
              Confirmar (conta de teste)
            </button>
          )}
          {erro && <p className="confirmar-erro" role="alert">{erro}</p>}
          <div className="acoes-botoes">
            <button ref={cancelarRef} type="button" className="acoes-btn" disabled={enviando} onClick={() => concluir(false)}>Cancelar</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
