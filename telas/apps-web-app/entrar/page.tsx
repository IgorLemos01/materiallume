'use client';
import { useFocoErro } from '../../components/envio-formulario';
import { useEffect, useState } from 'react';

// A-18: POST desde o primeiro HTML; sem JavaScript a senha vai no corpo, nunca na URL.
export default function Entrar() {
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const erroRef = useFocoErro(!ocupado && erro, ocupado);
  // Marca a hidratação: antes dela o envio é o formulário nativo (urlencoded).
  const [pronto, setPronto] = useState(false);
  useEffect(() => setPronto(true), []);
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const dados = new FormData(form);
    (form.elements.namedItem('senha') as HTMLInputElement).value = '';
    setOcupado(true); setErro('');
    try {
    const r = await fetch('/api/sessao/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: dados.get('email'), senha: dados.get('senha') }) });
    const corpo = await r.json().catch(() => ({}));
    if (r.ok && corpo.destino) window.location.assign(corpo.destino);
    else setErro(corpo.erro ?? 'Não foi possível entrar.');
    } catch { setErro('Não foi possível conectar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  return <main id="conteudo" tabIndex={-1} className="entrada"><h1>Entrar</h1>
    <form method="post" action="/api/sessao/entrar" onSubmit={enviar} data-pronto={pronto || undefined}><p><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="username" required /></p>
      <p><label htmlFor="senha">Senha</label><input id="senha" name="senha" type="password" autoComplete="current-password" required /></p>
      {erro && <p ref={erroRef} tabIndex={-1} role="alert">{erro}</p>}<button type="submit" disabled={ocupado}>Entrar</button></form>
    <p><a href="/entrar/recuperar">Esqueci minha senha</a></p></main>;
}
