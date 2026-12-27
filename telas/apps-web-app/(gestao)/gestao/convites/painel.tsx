'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFocoErro } from '../../../../components/envio-formulario';
import type { Convite, Dados } from './dados';
export function Painel({ dados }: { dados: Dados }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const erroRef = useFocoErro(!ocupado && erro, ocupado);
  const [aviso, setAviso] = useState('');
  const [perfilNovo,setPerfilNovo]=useState<string>(dados.perfil);
  const pedido = useRef<{ corpo: string; chave: string } | null>(null);
  const trancado = useRef(false);
  async function enviar(acao: string, corpo: Record<string, unknown>) {
    if (trancado.current) return;
    trancado.current = true; setOcupado(true); setErro(''); setAviso('');
    const serializado = JSON.stringify({ acao, ...corpo });
    if (pedido.current?.corpo !== serializado) pedido.current = { corpo: serializado, chave: crypto.randomUUID() };
    try {
      const r = await fetch(`/api/convites/${acao}`, { method:'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ versao: 1, ...corpo, chaveIdempotencia: pedido.current!.chave }) });
      const b = await r.json();
      // O servidor respondeu: a próxima tentativa é um pedido novo (reenvio conta no limite). Sem resposta, repete a mesma chave.
      if (!r.ok) { pedido.current = null; setErro(b.erro ?? 'Não foi possível concluir. Tente novamente.'); return; }
      pedido.current = null;
      setAviso(acao === 'cancelar' ? 'Convite cancelado.' : 'Convite solicitado. O e-mail chega em alguns minutos.');
      router.refresh();
    } catch { setErro('Não foi possível conectar. Tente novamente.'); }
    finally { trancado.current = false; setOcupado(false); }
  }
  function reenviar(c: Convite) {
    if (!c.email) return;
    void enviar('solicitar', { perfil: c.perfil, escolaId: dados.escolaId, email: c.email, ...(c.perfil === 'professor' ? { lotacoes: c.lotacoes } : {}) });
  }
  const data = (v: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: dados.fuso }).format(new Date(v));
  return <section aria-busy={ocupado}>
    <h2>Convidar {dados.perfil === 'professor' ? 'professor' : 'direção'}</h2>
    <form method="post" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const lotacoes = dados.turmas.filter(t => f.getAll('turma').includes(t.id)).map(t => ({ turmaId: t.id, componente: String(f.get(`componente-${t.id}`) ?? '').trim() })); if (lotacoes.some(l => !l.componente)) { setErro('Informe o componente de cada turma selecionada.'); return; } void enviar('solicitar', { perfil: f.get('perfil') ?? dados.perfil, escolaId: dados.escolaId, email: f.get('email'), ...(dados.perfil === 'professor' && f.get('perfil') !== 'coordenacao' ? { lotacoes } : {}) }); }}>
      {dados.perfil === 'professor' && <p><label htmlFor="perfil-convite">Perfil</label><select id="perfil-convite" name="perfil" value={perfilNovo} onChange={e=>setPerfilNovo(e.target.value)}><option value="professor">Professor</option><option value="coordenacao">Coordenação</option></select></p>}
      <p><label htmlFor="email-convite">E-mail profissional</label><input id="email-convite" name="email" type="email" required maxLength={254} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" /></p>
      {dados.perfil === 'professor' && perfilNovo==='professor' && <fieldset><legend>Turmas e componentes</legend><p>Selecione as turmas e informe o componente de cada uma.</p>{!dados.turmas.length && <p>Nenhuma turma cadastrada. O professor ficará sem acesso a alunos.</p>}{dados.turmas.map(t => <div key={t.id}><label><input name="turma" type="checkbox" value={t.id} /> {t.nome}</label><label htmlFor={`c-${t.id}`}>Componente — {t.nome}</label><input id={`c-${t.id}`} name={`componente-${t.id}`} maxLength={120} /></div>)}</fieldset>}
      <button disabled={ocupado}>Enviar convite</button>
    </form>
    {erro && <p role="alert" tabIndex={-1} ref={erroRef}>{erro}</p>}<p role="status">{ocupado ? 'Enviando…' : aviso}</p>
    <h2>Convites enviados</h2>
    {!dados.convites.length ? <p>Nenhum convite nesta escola.</p> : <ul>{dados.convites.map(c => <li key={c.id}><h3 style={{ overflowWrap: 'anywhere' }}>{c.email ?? 'E-mail removido'}</h3><p>{c.perfil === 'professor' ? 'Professor' : c.perfil === 'coordenacao' ? 'Coordenação' : c.perfil === 'direcao' ? 'Direção' : 'Secretaria'} · {c.estado === 'aceito' ? 'Aceito' : c.estado === 'pendente' ? 'Pendente' : c.estado === 'vencido' ? 'Vencido' : 'Cancelado'}</p><p>Criado em {data(c.criado_em)} · Validade: {data(c.expira_em)}</p>{c.lotacoes.map((l,i) => <p key={i}>{dados.turmas.find(t => t.id === l.turmaId)?.nome ?? 'Turma aprovada'} · {l.componente}</p>)}{c.pode_cancelar && <><button disabled={ocupado} onClick={() => reenviar(c)}>Reenviar convite</button> <button className="secundario" disabled={ocupado} onClick={() => void enviar('cancelar', { conviteId:c.id })}>Cancelar convite</button></>}</li>)}</ul>}
  </section>;
}
