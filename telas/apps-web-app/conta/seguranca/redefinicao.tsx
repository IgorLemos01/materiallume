'use client';
import { useFocoErro } from '../../../components/envio-formulario';
import { useState } from 'react';
import { redefinirConta } from './acoes';

export default function Redefinicao() {
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const erroRef = useFocoErro(!ocupado && falhou && mensagem, ocupado);
  const [solicitacao, setSolicitacao] = useState<string | null>(null);
  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const id = solicitacao ?? crypto.randomUUID();
    setSolicitacao(id); setFalhou(true); setOcupado(true); setMensagem('');
    try {
      const resultado = await redefinirConta({ pessoaId: dados.get('pessoa'), motivo: dados.get('motivo'), solicitacaoId: id });
      setFalhou('erro' in resultado);
      setMensagem('erro' in resultado ? resultado.erro ?? 'Não foi possível redefinir.' : `Segundo fator redefinido para a conta ${dados.get('pessoa')}. A conta receberá um aviso ao acessar a tela de segurança.`);
    } catch { setMensagem('Não foi possível conectar. Tente novamente com os mesmos dados.'); }
    finally { setOcupado(false); }
  }
  return <section aria-label="Redefinição administrativa"><h2>Redefinir segundo fator</h2>
    <p>Confirme a identidade da pessoa antes de continuar. O motivo ficará na auditoria. Não inclua dados de alunos.</p>
    <form method="post" onSubmit={enviar} onChange={() => setSolicitacao(null)}>
      <p><label htmlFor="pessoa">Identificador da conta</label><input id="pessoa" name="pessoa" required disabled={ocupado} /></p>
      <p><label htmlFor="motivo">Motivo da redefinição</label><textarea id="motivo" name="motivo" required minLength={10} maxLength={500} disabled={ocupado} /></p>
      <button disabled={ocupado}>Redefinir e registrar na auditoria</button>
    </form><p ref={erroRef} tabIndex={-1} role={falhou ? "alert" : "status"}>{ocupado ? 'Aguarde…' : mensagem}</p></section>;
}
