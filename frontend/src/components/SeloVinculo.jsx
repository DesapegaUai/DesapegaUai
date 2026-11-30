import '../styles/marketplace-selos.css';

// A roseta de 8 pontas arredondadas: desenho próprio do DesapegaUai, no estilo dos selos de "verificado" das
// redes sociais (sem usar arquivo nem nome de outra marca). O raio varia com cos(8θ); a conta roda uma vez só.
function desenharRoseta() {
  const pontos = [];
  for (let i = 0; i <= 160; i += 1) {
    const angulo = (i / 160) * Math.PI * 2;
    const raio = 10.1 + 1.15 * Math.cos(8 * angulo);
    pontos.push(`${(12 + raio * Math.cos(angulo - Math.PI / 2)).toFixed(2)} ${(12 + raio * Math.sin(angulo - Math.PI / 2)).toFixed(2)}`);
  }
  return `M${pontos.join('L')}Z`;
}
const ROSETA = desenharRoseta();
const NOME = 'Vínculo acadêmico verificado';

/**
 * Selo azul de quem entrou com o e-mail da UFV ou da Univiçosa (prévia de 29/11, opção A: só o selo, logo depois
 * do nome). A API diz só sim ou não: o e-mail não aparece. O leitor de tela fala "Vínculo acadêmico verificado",
 * e passar o mouse ou tocar mostra o mesmo texto numa dica.
 * tamanho: em px. anel: contorno branco, para o selo em cima do crachá verde claro.
 * focavel: false quando o selo fica dentro de um botão ou link (não pode ter um interativo dentro do outro).
 */
export default function SeloVinculo({ tamanho = 18, anel = false, focavel = true }) {
  return (
    <span className={`selo-vinculo${anel ? ' selo-vinculo-com-anel' : ''}`} role="img" aria-label={NOME} data-dica={NOME} tabIndex={focavel ? 0 : undefined}>
      <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {anel && <path className="selo-vinculo-anel" d={ROSETA} />}
        <path className="selo-vinculo-roseta" d={ROSETA} />
        <path className="selo-vinculo-visto" d="M7.6 12.3l3 3 5.8-6.1" />
      </svg>
    </span>
  );
}
