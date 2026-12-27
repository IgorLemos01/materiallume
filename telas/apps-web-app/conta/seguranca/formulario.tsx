'use client';
import { useFocoErro } from '../../../components/envio-formulario';
import { useEffect, useRef, useState } from 'react';
import { cadastrarAutenticador, confirmarCodigo, recuperarConta } from './acoes';

export default function Formulario({ fatorInicial }: { fatorInicial: string | null }) {
  const [fatorId, setFatorId] = useState(fatorInicial);
  const [cadastro, setCadastro] = useState<{ qr: string; chave: string } | null>(null);
  const instrucoes = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (cadastro) instrucoes.current?.focus();
  }, [cadastro]);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [origemErro, setOrigemErro] = useState<'codigo' | 'recuperacao' | null>(null);
  const erroRef = useFocoErro(erro && !origemErro && !ocupado, ocupado);
  useEffect(() => {
    if (erro && !ocupado && origemErro) document.getElementById(origemErro === 'codigo' ? 'codigo' : 'recuperacao')?.focus();
  }, [erro, ocupado, origemErro]);
  const tituloRecuperacao = useRef<HTMLHeadingElement>(null);
  const [recuperacao, setRecuperacao] = useState<{ codigos: string[]; destino: string } | null>(null);
  useEffect(() => {
    if (recuperacao) tituloRecuperacao.current?.focus();
  }, [recuperacao]);
  async function cadastrar() {
    setOrigemErro(null); setOcupado(true); setErro('');
    try {
      const resultado = await cadastrarAutenticador();
      if (resultado.erro) setErro(resultado.erro);
      else if ('fatorId' in resultado && resultado.fatorId && resultado.qr && resultado.chave) {
        setFatorId(resultado.fatorId); setCadastro({ qr: resultado.qr, chave: resultado.chave });
      }
    } catch { setErro('Não foi possível conectar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  async function confirmar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const codigo = new FormData(formulario).get('codigo');
    (formulario.elements.namedItem('codigo') as HTMLInputElement).value = '';
    setOrigemErro('codigo');
    setOcupado(true); setErro('');
    try {
      const resultado = await confirmarCodigo({ fatorId, codigo });
      if (resultado.erro) { setErro(resultado.erro); }
      else if (resultado.destino) {
        setCadastro(null);
        if (resultado.codigos) setRecuperacao({ codigos: resultado.codigos, destino: resultado.destino });
        else window.location.replace(resultado.destino);
      }
    } catch { setErro('Não foi possível conectar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  async function recuperar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const codigo = new FormData(formulario).get('recuperacao');
    (formulario.elements.namedItem('recuperacao') as HTMLInputElement).value = '';
    setOrigemErro('recuperacao');
    setOcupado(true); setErro('');
    try {
      const resultado = await recuperarConta(codigo);
      if ('erro' in resultado) { setErro(resultado.erro ?? 'Não foi possível recuperar a conta.'); }
      else window.location.replace('/conta/seguranca');
    } catch { setErro('Não foi possível conectar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  if (recuperacao) return <section aria-label="Códigos de recuperação">
    <h2 ref={tituloRecuperacao} tabIndex={-1}>Guarde seus códigos de recuperação</h2>
    <p>Estes dez códigos aparecem somente agora. Guarde em um lugar seguro. Cada código pode ser usado uma vez se você perder o celular.</p>
    <ol aria-label="Dez códigos de recuperação">{recuperacao.codigos.map((codigo) => <li key={codigo}><code style={{ overflowWrap: 'anywhere' }}>{codigo}</code></li>)}</ol>
    <button onClick={() => { const destino = recuperacao.destino; setRecuperacao(null); window.location.replace(destino); }}>Guardei os códigos. Continuar</button>
  </section>;
  return <section aria-label="Aplicativo autenticador" aria-busy={ocupado}>
    {!fatorId && <><p>Adicione sua conta a um aplicativo autenticador no celular.</p><button disabled={ocupado} onClick={cadastrar}>Cadastrar autenticador</button></>}
    {cadastro && <><h2 ref={instrucoes} tabIndex={-1}>Adicione a conta ao aplicativo</h2><p>Leia o QR no aplicativo autenticador ou digite a chave abaixo.</p>
      {/* O QR fica no estado desta página, sem gravação em disco ou armazenamento do navegador. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cadastro.qr} alt="QR para cadastrar a conta no aplicativo autenticador" width={220} height={220} style={{ maxWidth: '100%', height: 'auto' }} />
      <p>Chave de configuração: <code style={{ overflowWrap: 'anywhere' }}>{cadastro.chave}</code></p></>}
    {fatorId && <form method="post" onSubmit={confirmar}><p id="instrucao-codigo">Digite o código atual do aplicativo. Se ele mudar, use o novo código. Você pode tentar novamente.</p>
      <p><label htmlFor="codigo">Código de seis números</label><input id="codigo" name="codigo" disabled={ocupado} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required aria-describedby={erro && origemErro === 'codigo' ? 'instrucao-codigo erro-codigo' : 'instrucao-codigo'} aria-invalid={Boolean(erro && origemErro === 'codigo')} style={{ width: '100%', maxWidth: 280, padding: 12, font: 'inherit' }} /></p>
      <button disabled={ocupado} type="submit">Confirmar código</button></form>}
    {fatorId && <details><summary style={{ minHeight: 44, padding: '12px 0', cursor: 'pointer' }}>Perdi o acesso ao autenticador</summary>
      <p>Use um código de recuperação. Depois, cadastre e confirme um novo autenticador. Os códigos antigos serão invalidados.</p>
      <form method="post" onSubmit={recuperar}>
        <p><label htmlFor="recuperacao">Código de recuperação</label>
        <input id="recuperacao" name="recuperacao" disabled={ocupado} type="text" autoComplete="off" required minLength={39} maxLength={39}
          pattern="([0-9a-fA-F]{4}-){7}[0-9a-fA-F]{4}" spellCheck={false} aria-describedby={erro && origemErro === 'recuperacao' ? 'erro-codigo' : undefined} aria-invalid={Boolean(erro && origemErro === 'recuperacao')}
          style={{ width: '100%', maxWidth: 420, padding: 12, font: 'inherit' }} /></p>
        <button disabled={ocupado} type="submit">Usar código de recuperação</button>
      </form>
    </details>}
    <p role="status">{ocupado ? 'Aguarde…' : ''}</p><p ref={erroRef} tabIndex={-1} id="erro-codigo" role="alert">{erro}</p>
    <p><a href="/entrar">Voltar para entrar</a></p>
  </section>;
}
