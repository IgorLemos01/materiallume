'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { salvar } from './acoes';
import styles from './equipe.module.css';
import { mostrarData, type Dados, type Estado } from './modelo';
function Formulario({ escola, lotacao, professores, turmas }: { escola: string; lotacao?: string; professores: Dados['professores']; turmas: Dados['turmas'] }) {
  const [estado, acao, pendente] = useActionState(salvar, { mensagem: '' } as Estado);
  const [pedido, setPedido] = useState('');
  const [substituto, setSubstituto] = useState(false);
  const [campos, setCampos] = useState({ pessoa: '', turma: '', componente: '', desde: '', ate: '' });
  const campo = (nome: keyof typeof campos) => ({ value: campos[nome], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setCampos(c => ({ ...c, [nome]: e.target.value })) });
  const aviso = useRef<HTMLParagraphElement>(null);
  useEffect(() => { setPedido(crypto.randomUUID()); }, []);
  useEffect(() => { if (estado.mensagem) aviso.current?.focus(); if (estado.sucesso) setPedido(crypto.randomUUID()); }, [estado]);
  return <form action={acao}>
    <input type="hidden" name="acao" value={lotacao ? 'encerrar' : 'lotar'} />
    <input type="hidden" name="pedido" value={pedido} /><input type="hidden" name="escola" value={escola} />
    {lotacao ? <input type="hidden" name="lotacao" value={lotacao} /> : <>
      <p><label>Professor<select name="pessoa" required {...campo('pessoa')}><option value="" disabled>Selecione</option>{professores.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label></p>
      <p><label>Turma<select name="turma" required {...campo('turma')}><option value="" disabled>Selecione</option>{turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label></p>
      <p><label>Componente<input name="componente" {...campo('componente')} required maxLength={120} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" /></label></p>
      <p><label>Data de início<input name="desde" {...campo('desde')} required placeholder="DD/MM/AAAA" inputMode="numeric" /></label></p>
      <p><label><input type="checkbox" checked={substituto} onChange={e => setSubstituto(e.target.checked)} /> É substituto</label></p>
      <input type="hidden" name="substituto" value={substituto ? 'sim' : 'nao'} />
    </>}
    <p><label>{lotacao ? 'Data de encerramento' : 'Data de fim'}<input name="ate" {...campo('ate')} required={!!lotacao || substituto} placeholder="DD/MM/AAAA" inputMode="numeric" /></label></p>
    {lotacao && <p>O último dia é inclusivo. O histórico fica guardado.</p>}
    <button disabled={pendente || !pedido}>{pendente ? 'Salvando…' : lotacao ? 'Confirmar encerramento' : 'Pôr na turma'}</button>
    {estado.mensagem && <p ref={aviso} tabIndex={-1} role={estado.sucesso ? 'status' : 'alert'}>{estado.mensagem}</p>}
  </form>;
}
export function Painel({ dados }: { dados: Dados }) {
  return <div className={styles.tela}>
    <h2>Professores da escola</h2>
    {!dados.professores.length && <p>Nenhum professor vinculado a esta escola.</p>}
    {dados.professores.map(p => {
      const registros = dados.lotacoes.filter(l => l.pessoaId === p.id);
      return <section key={p.id} aria-label={p.nome}><h3>{p.nome}</h3>{!registros.some(l => l.desde <= dados.hoje && (!l.ate || l.ate >= dados.hoje)) && <p>Sem turma</p>}
        {registros.map(l => <article key={l.id}><h4>{dados.turmas.find(t => t.id === l.turmaId)?.nome ?? 'Turma indisponível'} · {l.componente}</h4>
          <p>De {mostrarData(l.desde)} até {l.ate ? mostrarData(l.ate) : 'sem data de fim'}</p>
          <details><summary>Encerrar ou ajustar data de fim</summary><Formulario escola={dados.escolaId} lotacao={l.id} professores={[]} turmas={[]} /></details>
        </article>)}
      </section>;
    })}
    {!!dados.professores.length && !!dados.turmas.length && <section aria-label="Pôr professor na turma"><h2>Pôr professor na turma</h2><p>Para substituir temporariamente, informe a data de fim. O titular continua com a turma.</p><p>Para trocar o titular, registre o último dia dele e depois vincule o novo professor.</p><Formulario escola={dados.escolaId} professores={dados.professores} turmas={dados.turmas} /></section>}
    {!dados.turmas.length && <p>Nenhuma turma cadastrada nesta escola.</p>}
  </div>;
}
