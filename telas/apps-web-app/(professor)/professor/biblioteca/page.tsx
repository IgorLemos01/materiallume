import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { criarClienteServidor, obterSessao } from '../../../../lib/sessao/servidor';
import { escolherModo } from '../../../../lib/sessao/modo';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import { buscar, Consulta, type ItemBiblioteca } from './dados';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';

export const metadata: Metadata = { title: 'Biblioteca · Professor' };
export default async function Biblioteca({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const tipo = params.tipo === 'componente' ? 'componente' : 'bncc';
  const termo = typeof params.termo === 'string' ? params.termo : '';
  const teste = escolherModo() === 'memoria' && modoTesteAtivo()
    ? lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value) : null;
  const autorizado = teste ? teste.perfil === 'professor' : (await obterSessao())?.perfil === 'professor';
  if (!autorizado) return <><h1>Biblioteca</h1><p role="alert">Sem permissão para consultar a biblioteca.</p></>;
  let itens: ItemBiblioteca[] = [];
  let erro = '';
  const consulta = Consulta.safeParse({ tipo, termo });
  if (termo && !consulta.success) erro = consulta.error.issues[0]?.message ?? 'Confira o termo de busca.';
  if (termo && consulta.success) {
    try {
      if (teste) {
        if (teste.cenario === 'tristeza') throw new Error('teste');
        if (termo.trim().toUpperCase() === 'EF05MA03' || termo.trim().toLowerCase() === 'matemática')
          itens = [{ id: 'teste:1', titulo: 'Recurso de demonstração', fonte: 'Instituição de demonstração', licenca: 'CC0', licenca_trecho: 'Este recurso de demonstração está sob CC0.', url_origem: 'https://example.org/recurso', atribuicao: null }];
      } else {
        const cliente = await criarClienteServidor();
        if (!cliente) throw new Error('conexão');
        itens = await buscar(cliente, consulta.data);
      }
    } catch { erro = 'Não foi possível consultar a biblioteca. Tente novamente.'; }
  }
  return <>
    <style>{`.biblioteca-form {display:flex;flex-wrap:wrap;gap:16px;align-items:end;margin:24px 0}.biblioteca-form label{display:grid;gap:6px;margin:0;max-width:100%}.biblioteca-habilidade{overflow-wrap:anywhere;margin:16px 0}.biblioteca-item{padding:24px;margin-bottom:16px;border:1px solid var(--linha);border-radius:var(--raio-cartao);background:var(--superficie);box-shadow:var(--sombra-1);overflow-wrap:anywhere}.biblioteca-item blockquote{margin:12px 0;padding:12px 16px;border:1px solid var(--linha);border-radius:var(--raio);background:var(--fundo);white-space:pre-wrap}`}</style>
<h1>Biblioteca</h1>
    <p>Encontre recursos por habilidade da BNCC ou componente curricular. Consulte o conteúdo na fonte original.</p>
    <form className="biblioteca-form" action="/professor/biblioteca">
      <label>Buscar por<select name="tipo" defaultValue={tipo}><option value="bncc">Código da BNCC</option><option value="componente">Componente curricular</option></select></label>
      <label>Termo de busca<input name="termo" defaultValue={termo} required maxLength={80} aria-describedby="ajuda-busca" spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" /></label>
      <button type="submit">Buscar</button>
    </form>
    <p id="ajuda-busca">Exemplos: EF05MA03 ou Matemática. A busca por componente usa o nome completo.</p>
    {tipo === 'bncc' && termo && consulta.success && <p className="biblioteca-habilidade"><strong>Habilidade da BNCC:</strong>{' '}<HabilidadeBncc codigo={termo} /></p>}
    {erro ? <div role="alert"><h2>Confira a busca</h2><p>{erro}</p><a href={`/professor/biblioteca?tipo=${tipo}&termo=${encodeURIComponent(termo)}`}>Tentar novamente</a></div>
      : <section aria-label="Resultados" aria-live="polite"><h2>{!termo ? 'Comece uma busca' : itens.length ? `${itens.length} recurso(s) encontrado(s)` : 'Nenhum recurso encontrado'}</h2>
        {!termo ? <p>Informe um código da BNCC ou um componente curricular.</p> : !itens.length ? <p>Confira o termo ou tente outro código ou componente.</p> : itens.map(item => <article className="biblioteca-item" key={item.id}>
          <h3>{item.titulo}</h3><p>Instituição / fonte: {item.fonte}</p><p>Licença: {item.licenca}</p>
          <p>Trecho da fonte que comprova a licença:</p><blockquote>{item.licenca_trecho}</blockquote>
          {item.atribuicao && <p>{item.atribuicao}</p>}<a href={item.url_origem}>Abrir fonte original — {item.titulo}</a>
        </article>)}</section>}
  </>;
}
