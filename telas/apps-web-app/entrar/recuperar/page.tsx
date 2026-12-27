'use client';
import { useRef, useState } from 'react';
import { useFocoErro } from '../../../components/envio-formulario';

export default function RecuperarSenha() {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const pedido = useRef<{ email: string; chave: string } | null>(null);
  const erroRef = useFocoErro(!ocupado && erro, ocupado);
  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const email = String(new FormData(evento.currentTarget).get('email')).trim().toLowerCase();
    if (pedido.current?.email !== email) pedido.current = { email, chave: crypto.randomUUID() };
    setOcupado(true); setErro(''); setMensagem('');
    try {
      const resposta = await fetch('/api/sessao/recuperar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': pedido.current!.chave }, body: JSON.stringify({ email }) });
      const corpo = await resposta.json();
      if (resposta.ok) { setMensagem(corpo.mensagem); pedido.current = null; }
      else setErro(corpo.erro ?? 'Não foi possível pedir o link. Tente novamente.');
    } catch { setErro('Não foi possível conectar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  return <main id="conteudo" tabIndex={-1} className="entrada"><h1>Recuperar senha</h1>
    <p>Digite o e-mail da sua conta para receber um link.</p>
    <form method="post" onSubmit={enviar}>
      <p><label htmlFor="email-recuperacao">E-mail</label><input id="email-recuperacao" name="email" type="email" autoComplete="email" maxLength={254} required /></p>
      {erro && <p ref={erroRef} tabIndex={-1} role="alert">{erro}</p>}
      <button disabled={ocupado} type="submit">{ocupado ? 'Enviando…' : 'Pedir link'}</button>
    </form>
    {mensagem && <p role="status">{mensagem}</p>}
    <p>Aluno sem e-mail? Peça ajuda à escola.</p>
    <p><a href="/entrar">Voltar à entrada</a></p>
  </main>;
}
