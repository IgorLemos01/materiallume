'use client';
import { useSyncExternalStore } from 'react';
import { enderecoDeFonteDaLista, type RecursoParaOAluno } from '../../../../../../packages/server/src/sala/recurso';

const assinar = (avisar: () => void) => {
  window.addEventListener('online', avisar); window.addEventListener('offline', avisar);
  return () => { window.removeEventListener('online', avisar); window.removeEventListener('offline', avisar); };
};
const estaOnline = () => navigator.onLine;

/**
 * Recurso da etapa. Interativo (licença verificada, endereço de fonte da lista) abre aqui mesmo, em quadro isolado:
 * `sandbox` sem `allow-top-navigation` e sem `allow-forms`; o endereço é sempre de outra origem (conferido aqui de novo),
 * então o quadro não alcança cookies nem a sessão do app. O conteúdo é o da fonte, sem cópia nem alteração.
 */
export function RecursoDaEtapa({ recurso }: { recurso: RecursoParaOAluno }) {
  const online = useSyncExternalStore(assinar, estaOnline, () => true);
  const i = recurso.interativo;
  if (!i || !enderecoDeFonteDaLista(i.url)) return <p><a href={recurso.url} target="_blank" rel="noopener noreferrer">{recurso.titulo}</a></p>;
  return (
    <section aria-labelledby="recurso-titulo" data-testid="recurso-interativo" style={{ marginTop: 12 }}>
      <h4 id="recurso-titulo" style={{ margin: '0 0 4px' }}>{recurso.titulo}</h4>
      <p style={{ margin: '0 0 8px' }}>
        Fonte: {i.fonte}. Licença: {i.licencaUrl ? <a href={i.licencaUrl} target="_blank" rel="noopener noreferrer">{i.licenca}</a> : i.licenca}.
      </p>
      {online || i.guardado ? (
        <iframe
          title={`Recurso: ${recurso.titulo}`} src={i.url} loading="lazy" referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin" allow="" data-testid="recurso-quadro"
          style={{ width: '100%', height: 'min(70vh, 32rem)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', background: 'var(--superficie)' }}
        />
      ) : (
        <p role="status" data-testid="recurso-sem-internet">Este recurso precisa de internet.</p>
      )}
    </section>
  );
}
