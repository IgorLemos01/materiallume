'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useState, useRef } from 'react';
import { carregar, salvar, desativar } from './servidor';
import type { Resultado } from './modelo';
import styles from './painel.module.css';

export default function Painel({ inicial }: { inicial: Resultado }) {
  const [resultado, setResultado] = useState(inicial);
  const [tipo, setTipo] = useState('pessoa');
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [falhou, setFalhou] = useState(false);
  const erroRef = useFocoErro(!ocupado && falhou && mensagem, ocupado);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const id = useRef<string | null>(null);
  async function atualizar() { setOcupado(true); try { setResultado(await carregar()); } catch { setResultado({ estado: 'erro' }); } finally { setOcupado(false); } }
  async function cadastrar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault(); const form = evento.currentTarget;
    if (ocupado) return;
    setOcupado(true); setMensagem(''); setFalhou(true);
    const dados = Object.fromEntries(new FormData(form));
    id.current ??= crypto.randomUUID();
    try {
      const erro = await salvar({ ...dados, id: id.current, pessoa: tipo === 'pessoa' ? dados.pessoa : '', agente: tipo === 'agente_ia' ? dados.agente : '', canal: tipo === 'agente_ia' ? 'paperclip' : dados.canal });
      if (erro) setMensagem(erro);
      else { setFalhou(false); id.current = null; form.reset(); setTipo('pessoa'); setResultado(await carregar()); setMensagem(`Técnico cadastrado: ${dados.rotulo}.`); }
    } catch { setMensagem('Não foi possível salvar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  async function inativar(alvo: string) {
    setOcupado(true); setMensagem(''); setFalhou(true);
    try { const erro = await desativar(alvo); setFalhou(!!erro); setMensagem(erro ?? `Técnico desativado: ${resultado.estado === 'pronto' ? resultado.lista.find(r => r.id === alvo)?.rotulo ?? 'técnico selecionado' : 'técnico selecionado'}.`); if (!erro) { setResultado(await carregar()); setConfirmar(null); } }
    catch { setMensagem('Não foi possível desativar. Tente novamente.'); }
    finally { setOcupado(false); }
  }
  return <div className={styles.painel} aria-busy={ocupado}>
    <h1>Responsáveis por incidente</h1>
    <p>Consulte os responsáveis e a ordem de escalonamento. O Comandante cadastra os técnicos.</p>
    {resultado.estado === 'sem-permissao' ? <section><h2>Acesso restrito</h2><p>Esta página é exclusiva da administração Crânios.</p></section>
      : resultado.estado === 'erro' ? <section role="alert"><h2>Não foi possível carregar</h2><p>Tente novamente em alguns instantes.</p><button disabled={ocupado} onClick={atualizar}>Tentar novamente</button></section>
      : <>
        <section aria-labelledby="lista"><h2 id="lista">Equipe de resposta</h2>
          {resultado.lista.length === 0 ? <p>Nenhum responsável cadastrado.</p> : <ul className={styles.lista}>{resultado.lista.map(r => <li key={r.id}>
            <div><h3>{r.rotulo}</h3><p>{r.tipo === 'pessoa' ? 'Pessoa' : 'Agente de IA'} · {({ comandante: 'Comandante', decisor: 'Decisor', tecnico: 'Técnico' })[r.papel]}</p>
              <p>Ordem {r.ordem} · {r.ativo ? 'Ativo' : 'Inativo'}</p><p>{r.canal} · <span aria-label="Contato mascarado">{r.contatoMascarado}</span></p></div>
            {resultado.comandante && r.papel === 'tecnico' && r.ativo && <div>
              {confirmar === r.id ? <><p>Desativar {r.rotulo}?</p><button disabled={ocupado} onClick={() => inativar(r.id)}>Confirmar desativação</button> <button disabled={ocupado} onClick={() => setConfirmar(null)}>Cancelar</button></>
                : <button disabled={ocupado} onClick={() => setConfirmar(r.id)}>Desativar {r.rotulo}</button>}
            </div>}
          </li>)}</ul>}
        </section>
        {resultado.comandante ? <section aria-labelledby="cadastro"><h2 id="cadastro">Cadastrar técnico</h2><p>Use a conta da pessoa ou a referência do agente. Cada técnico ativo precisa de uma ordem própria.</p>
          <form method="post" onSubmit={cadastrar}><fieldset disabled={ocupado}><legend>Dados do técnico</legend>
            <label>Tipo<select name="tipo" value={tipo} onChange={e => setTipo(e.target.value)}><option value="pessoa">Pessoa</option><option value="agente_ia">Agente de IA</option></select></label>
            <label>Identificação<input name="rotulo" required maxLength={80} autoComplete="off" /></label>
            {tipo === 'pessoa' ? <><label>UUID da conta<input name="pessoa" required autoComplete="off" spellCheck={false} autoCorrect="off" autoCapitalize="off" /></label>
              <label>Canal<select name="canal"><option value="email">E-mail</option><option value="telefone">Telefone</option><option value="whatsapp">WhatsApp</option></select></label></>
              : <><label>Referência do agente<input name="agente" required maxLength={120} autoComplete="off" spellCheck={false} autoCorrect="off" autoCapitalize="off" /></label><p>Canal: Paperclip</p></>}
            <label>Contato<input name="contato" required minLength={3} maxLength={200} autoComplete="off" spellCheck={false} autoCorrect="off" autoCapitalize="off" /></label>
            <label>Ordem de escalonamento<input name="ordem" type="number" min={1} max={99} step={1} required /></label>
            <button type="submit">{ocupado ? 'Salvando…' : 'Cadastrar técnico'}</button>
          </fieldset></form></section> : <p>Somente o Comandante pode cadastrar ou desativar técnicos.</p>}
      </>}
    <p ref={erroRef} tabIndex={-1} role={falhou ? "alert" : "status"} aria-live="polite">{mensagem}</p>
  </div>;
}
