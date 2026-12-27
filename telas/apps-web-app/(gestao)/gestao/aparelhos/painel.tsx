'use client';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { useActionState } from 'react';
import { cadastrarAparelho, revogarAparelho, type EstadoAparelho } from './acoes';

const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 20, margin: '16px 0', maxWidth: '40rem' } as const;

export function Painel({ inicial }: { inicial: EstadoAparelho }) {
  // Um estado só: o resultado de uma ação substitui o da outra.
  const [atual, agir, ocupado] = useActionState(async (antes: EstadoAparelho, dados: FormData) => {
    const r = await (dados.has('revogar') ? revogarAparelho() : cadastrarAparelho(antes, dados)).catch(() => ({ erro: 'Não foi possível conectar. Tente novamente.' } as EstadoAparelho));
    if (dados.has('revogar') && r.ok && antes.mesa) r.ok = `Mesa ${antes.mesa}: ${r.ok}`;
    return r.erro ? { mesa: antes.mesa, ativo: antes.ativo, erro: r.erro } : r;
  }, inicial);
  const erroRef = useFocoErro(atual.erro, atual);
  const msg = atual.erro ?? atual.ok;
  return (
    <section style={caixa} aria-labelledby="este">
      <h2 id="este">Este aparelho</h2>
      <p>{atual.mesa && atual.ativo ? `É a mesa ${atual.mesa}.` : atual.mesa ? `Foi a mesa ${atual.mesa} e está revogado.` : 'Ainda não é uma mesa.'}</p>
      <form action={agir} onSubmit={enviarSemLimpar(agir)}>
        <label htmlFor="mesa">Número da mesa</label>{' '}
        <input id="mesa" name="mesa" type="number" min={1} max={200} required inputMode="numeric" />{' '}
        <button type="submit" disabled={ocupado}>Este aparelho é a mesa</button>
      </form>
      {atual.mesa && atual.ativo && <form action={agir} onSubmit={enviarSemLimpar(agir)}><button type="submit" name="revogar" value="1" disabled={ocupado}>Revogar este aparelho</button></form>}
      {msg && <p ref={erroRef} tabIndex={-1} role={atual.erro ? "alert" : "status"}>{msg}</p>}
    </section>
  );
}
