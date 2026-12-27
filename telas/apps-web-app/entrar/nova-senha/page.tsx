'use client';
import { useEffect, useRef, useState } from 'react';
import { useFocoErro } from '../../../components/envio-formulario';

export default function NovaSenha() {
  const token = useRef<string | null>(null);
  const leuToken = useRef(false);
  const pedido = useRef<{ hash: string; chave: string } | null>(null);
  const [estado, setEstado] = useState<'inicio' | 'confirmando' | 'valido' | 'invalido'>('inicio');
  const [pronto, setPronto] = useState(false); // antes disso o clique se perderia em silêncio
  const [ocupado, setOcupado] = useState(false);
  const [exigeMfa, setExigeMfa] = useState(false);
  const [erro, setErro] = useState('');
  const erroRef = useFocoErro(!ocupado && erro, ocupado);
  useEffect(() => {
    // Colar outro link na mesma aba só muda o fragmento: a página não recarrega, então ela escuta a mudança.
    const ler = () => {
      const novo = new URLSearchParams(window.location.hash.slice(1)).get('token_hash');
      if (leuToken.current && !novo) return;
      leuToken.current = true;
      token.current = novo;
      // O token fica só em memória. Fragmentos não chegam ao servidor ou Referer.
      window.history.replaceState(null, '', '/entrar/nova-senha');
      setErro(''); setEstado(novo ? 'inicio' : 'invalido'); setPronto(true);
    };
    ler();
    window.addEventListener('hashchange', ler);
    return () => window.removeEventListener('hashchange', ler);
  }, []);
  async function confirmar() {
    if (estado !== 'inicio') return;
    setEstado('confirmando'); setErro('');
    try {
      const resposta = await fetch('/api/sessao/nova-senha', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token.current }) });
      const corpo = await resposta.json();
      if (resposta.ok) { setExigeMfa(Boolean(corpo.exigeMfa)); setEstado('valido'); token.current = null; }
      else { setEstado('invalido'); setErro(corpo.erro); }
    } catch { setEstado('inicio'); setErro('Não foi possível conectar. Tente novamente.'); }
  }
  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const form = evento.currentTarget;
    const dados = new FormData(form);
    if (dados.get('senha') !== dados.get('confirmacao')) { setErro('As senhas precisam ser iguais.'); return; }
    setOcupado(true); setErro('');
    form.reset();
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(dados.get('senha'))));
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      if (pedido.current?.hash !== hash) pedido.current = { hash, chave: crypto.randomUUID() };
      const resposta = await fetch('/api/sessao/nova-senha', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': pedido.current!.chave }, body: JSON.stringify({ senha: dados.get('senha'), ...(exigeMfa ? { codigo: dados.get('codigo') } : {}) }) });
      const corpo = await resposta.json();
      if (resposta.ok) window.location.assign('/entrar');
      else { setErro(corpo.erro ?? 'Não foi possível trocar a senha.'); if (corpo.exigeMfa) setExigeMfa(true); if (resposta.status === 401) setEstado('invalido'); }
    } catch { setErro('Não foi possível conectar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  return <main id="conteudo" tabIndex={-1} className="entrada"><h1>Definir nova senha</h1>
    {(estado === 'inicio' || estado === 'confirmando') && <><p>Confirme o link para definir sua nova senha.</p><button disabled={!pronto || estado === 'confirmando'} onClick={confirmar}>Confirmar link</button></>}
    {estado === 'valido' && <form method="post" onSubmit={enviar}>
      <p>Use de 12 a 200 caracteres.</p>
      <p><label htmlFor="nova-senha">Nova senha</label><input id="nova-senha" name="senha" type="password" autoComplete="new-password" minLength={12} maxLength={200} required /></p>
      <p><label htmlFor="confirmacao">Repita a nova senha</label><input id="confirmacao" name="confirmacao" type="password" autoComplete="new-password" minLength={12} maxLength={200} required /></p>
      {exigeMfa && <><p>Confirme o segundo fator para trocar a senha. Sem o autenticador, peça ajuda à escola.</p>
        <p><label htmlFor="codigo">Código do autenticador</label><input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required /></p></>}
      <button disabled={ocupado} type="submit">{ocupado ? 'Salvando…' : 'Salvar nova senha'}</button>
    </form>}
    {estado === 'invalido' && <p>Link inválido, vencido ou já usado. Peça outro link.</p>}
    {erro && <p ref={erroRef} tabIndex={-1} role="alert">{erro}</p>}
    <p><a href="/entrar/recuperar">Pedir outro link</a></p>
    <p><a href="/entrar">Voltar à entrada</a></p>
  </main>;
}
