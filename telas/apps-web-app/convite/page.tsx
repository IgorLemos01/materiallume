'use client';
import { useEffect, useRef, useState } from 'react';
import { useFocoErro } from '../../components/envio-formulario';
export default function Convite() {
  const link = useRef<{ token:string; tokenHash:string; tipo:string } | null>(null);
  const leu = useRef(false);
  const chave = useRef('');
  const [convite, setConvite] = useState<{ escola:string; perfil:string } | null>(null);
  const [estado, setEstado] = useState('carregando');
  const [erro, setErro] = useState('');
  const erroRef = useFocoErro(erro, estado === 'enviando' || estado === 'confirmando');
  const [nova, setNova] = useState(false);
  const ocupado = useRef(false);
  useEffect(() => {
    if (leu.current) return; leu.current = true;
    const f = new URLSearchParams(location.hash.slice(1));
    link.current = { token:f.get('convite') ?? '', tokenHash:f.get('token_hash') ?? '', tipo:f.get('type') ?? '' };
    history.replaceState(null,'','/convite');
    chave.current = crypto.randomUUID();
    if (!link.current.token || !link.current.tokenHash) { setEstado('invalido'); return; }
    fetch('/api/convites/conferir', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ token:link.current.token }) }).then(async r => { const b = await r.json(); if (!r.ok) throw new Error(b.erro); setConvite(b.convite); setEstado('inicio'); }).catch(e => { setErro(e.message ?? 'Não foi possível carregar o convite.'); setEstado('invalido'); });
  },[]);
  async function confirmar() {
    if (ocupado.current || !link.current) return; ocupado.current = true; setEstado('confirmando'); setErro('');
    try { const r = await fetch('/api/convites/confirmar', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(link.current) }); const b = await r.json(); if (!r.ok) throw new Error(b.erro); link.current.tokenHash = ''; setNova(b.nova); setEstado('formulario'); }
    catch(e) { setErro(e instanceof Error ? e.message : 'Não foi possível confirmar.'); setEstado('inicio'); }
    finally { ocupado.current = false; }
  }
  async function aceitar(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (ocupado.current || !link.current) return;
    const form = e.currentTarget; const f = new FormData(form);
    if (nova && f.get('senha') !== f.get('confirmacao')) { setErro('As senhas precisam ser iguais.'); return; }
    ocupado.current = true; setEstado('enviando'); setErro('');
    try { const r = await fetch('/api/convites/aceitar', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ token:link.current.token, chaveIdempotencia:chave.current, nome:f.get('nome'), ...(nova ? { senha:f.get('senha') } : {}) }) }); const b = await r.json(); if (!r.ok) throw new Error(b.erro); form.reset(); link.current = null; location.assign(b.destino); }
    catch(e) { setErro(e instanceof Error ? e.message : 'Não foi possível conectar. Tente novamente.'); setEstado('formulario'); }
    finally { ocupado.current = false; }
  }
  return <main className="entrada" id="conteudo" tabIndex={-1}><h1>Convite de acesso</h1>{estado === 'carregando' && <p role="status">Carregando convite…</p>}{convite && <><h2>{convite.escola}</h2><p>Perfil: {convite.perfil === 'professor' ? 'Professor' : convite.perfil === 'coordenacao' ? 'Coordenação' : convite.perfil === 'direcao' ? 'Direção' : 'Secretaria'}</p></>}{(estado === 'inicio' || estado === 'confirmando') && <><p>Confirme o link recebido para continuar.</p><button disabled={estado === 'confirmando'} onClick={confirmar}>Confirmar convite</button></>}{(estado === 'formulario' || estado === 'enviando') && <form method="post" onSubmit={aceitar}><p><label htmlFor="nome-convidado">Seu nome</label><input id="nome-convidado" name="nome" required maxLength={120} autoComplete="name" /></p>{nova ? <><p><label htmlFor="senha-convidado">Crie sua senha</label><input id="senha-convidado" name="senha" type="password" required minLength={12} maxLength={200} autoComplete="new-password" /></p><p><label htmlFor="confirmacao-convidado">Repita a senha</label><input id="confirmacao-convidado" name="confirmacao" type="password" required minLength={12} maxLength={200} autoComplete="new-password" /></p></> : <p>Sua conta mantém a senha atual.</p>}<button disabled={estado === 'enviando'}>Aceitar convite</button></form>}{erro && <p role="alert" tabIndex={-1} ref={erroRef}>{erro}</p>}{estado === 'invalido' && <p>Link indisponível. Peça um novo convite à direção ou à secretaria.</p>}</main>;
}
