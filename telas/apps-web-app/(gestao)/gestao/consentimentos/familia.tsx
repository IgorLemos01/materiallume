'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import s from './tela.module.css';
import { useEffect, useState } from 'react';
import { Previa, type Previsto } from '../../../api/gestao/pedido-familia/modelo';
type Arquivos = { html: string; json?: string };
const url = (conteudo: string, tipo: string) => URL.createObjectURL(new Blob([conteudo], { type: `${tipo};charset=utf-8` }));
export function PedidoFamilia({ alunoId, alunoNome }: { alunoId: string; alunoNome: string }) {
  const [pendente, alterarPendente] = useState(false);
  const [mensagem, alterarMensagem] = useState('');
  const [falhou, setFalhou] = useState(false);
  const erroRef = useFocoErro(!pendente && falhou && mensagem, pendente);
  const [arquivos, alterarArquivos] = useState<Arquivos | null>(null);
  const [previa, alterarPrevia] = useState<{ dados: Previsto; pedido: string } | null>(null);
  const [excluido, alterarExcluido] = useState(false);
  useEffect(() => () => { if (arquivos) { URL.revokeObjectURL(arquivos.html); if (arquivos.json) URL.revokeObjectURL(arquivos.json); } }, [arquivos]);
  async function enviar(form: HTMLFormElement, acao: string) {
    alterarPendente(true); setFalhou(false); alterarMensagem(''); alterarArquivos(null);
    const campos = new FormData(form);
    // A chave nasce com a prévia: repetir a exclusão depois de uma falha de rede não apaga duas vezes.
    const corpo = acao === 'excluir' ? { aluno: alunoId, acao, codigo: campos.get('codigo'), nome: campos.get('nome'), pedido: previa?.pedido }
      : { aluno: alunoId, acao, codigo: campos.get('codigo') };
    if (acao !== 'excluir') alterarPrevia(null);
    form.querySelector<HTMLInputElement>('input[name="codigo"]')!.value = '';
    try {
      const r = await fetch('/api/gestao/pedido-familia', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const dados = await r.json();
      if (!r.ok) { setFalhou(true); alterarMensagem(dados.mensagem ?? 'Não foi possível consultar.'); return; }
      if (acao === 'previa') { alterarPrevia({ dados: Previa.parse(dados.previa), pedido: crypto.randomUUID() }); return; }
      if (typeof dados.html !== 'string') throw new Error('resposta');
      if (acao === 'excluir') {
        alterarPrevia(null); alterarExcluido(true); alterarArquivos({ html: url(dados.html, 'text/html') });
        alterarMensagem('Dados excluídos. Baixe o comprovante e entregue somente ao responsável autorizado.');
        return;
      }
      if (typeof dados.json !== 'string') throw new Error('resposta');
      alterarArquivos({ html: url(dados.html, 'text/html'), json: url(dados.json, 'application/json') });
      alterarMensagem('Dados prontos. Baixe os dois arquivos e entregue somente ao responsável autorizado.');
    } catch { setFalhou(true); alterarMensagem('Não foi possível consultar. Tente novamente.'); }
    finally { alterarPendente(false); }
  }
  const aoEnviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const botao = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    void enviar(e.currentTarget, botao?.value ?? 'exportar');
  };
  const codigo = <label>Código novo do autenticador<input name="codigo" required pattern="[0-9]{6}" minLength={6} maxLength={6} inputMode="numeric" autoComplete="off" spellCheck={false} autoCorrect="off" autoCapitalize="off" /></label>;
  const p = previa?.dados;
  return <section aria-label="Pedido da família">
    <p>Use um código novo do autenticador para cada consulta. A exclusão só acontece depois da prévia e do nome do aluno digitado.</p>
    {!excluido && <form method="post" className={s.formulario} onSubmit={aoEnviar}>
      <fieldset disabled={pendente}><legend>Confirmar consulta da família</legend>
        {codigo}
        <button type="submit" value="exportar">Baixar os dados</button>{' '}<button className="secundario" type="submit" value="previa">Ver a prévia da exclusão</button>
      </fieldset>
    </form>}
    <p ref={erroRef} tabIndex={-1} role={falhou ? 'alert' : 'status'} aria-live="polite">{pendente ? 'Consultando…' : mensagem}</p>
    {arquivos && (arquivos.json
      ? <p><a href={arquivos.html} download="dados-do-aluno.html">Baixar HTML para a família</a>{' · '}<a href={arquivos.json} download="dados-do-aluno.json">Baixar JSON com os mesmos dados</a></p>
      : <p><a href={arquivos.html} download="exclusao-de-dados.html">Baixar o comprovante para a família</a></p>)}
    {p && <div>
      <p role="status"><strong>Prévia. Nada foi apagado ainda.</strong></p>
      <p>{p.base_legal}</p>
      <div className="tabela-rolavel" role="region" aria-label="O que fica" tabIndex={0}><table><caption>O que fica</caption><thead><tr><th scope="col">Dado</th><th scope="col">Registros</th><th scope="col">Por quê</th></tr></thead><tbody>{p.mantido.map(m => <tr key={m.tabela}><th scope="row">{m.dado}</th><td>{m.linhas}</td><td>{m.motivo}</td></tr>)}</tbody></table></div>
      <div className="tabela-rolavel" role="region" aria-label="O que fica sem o texto livre" tabIndex={0}><table><caption>O que fica sem o texto livre</caption><thead><tr><th scope="col">Dado</th><th scope="col">O que sai</th><th scope="col">Registros</th></tr></thead><tbody>{p.anonimizado.map(a => <tr key={a.tabela}><th scope="row">{a.dado}</th><td>{a.o_que_saiu}</td><td>{a.linhas}</td></tr>)}</tbody></table></div>
      <div className="tabela-rolavel" role="region" aria-label="O que sai" tabIndex={0}><table><caption>O que sai</caption><thead><tr><th scope="col">Dado</th><th scope="col">Registros</th></tr></thead><tbody>{p.apagado.map(a => <tr key={a.tabela}><th scope="row">{a.dado}</th><td>{a.linhas}</td></tr>)}</tbody></table></div>
      <p>{p.inteligencia_artificial}</p>
      <form method="post" className={s.formulario} onSubmit={aoEnviar}>
        <fieldset disabled={pendente}><legend>Excluir os dados de {alunoNome}</legend>
          <p>Não dá para desfazer.</p>
          <label>Digite o nome do aluno para confirmar<input name="nome" required maxLength={200} autoComplete="off" spellCheck={false} /></label>
          {codigo}
          <button className={s.perigo} type="submit" value="excluir">Excluir os dados</button>
        </fieldset>
      </form>
    </div>}
  </section>;
}
