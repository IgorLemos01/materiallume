'use client';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { CampoAluno } from '../../../../components/campo-aluno';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { entrarNaAula, lerEstado, sairDaAula } from './acoes';
import type { EstadoAula } from './dominio';
import { AtividadeDaMesa } from './atividade';
import { QuadroDoAlunoVista, useQuadroAluno } from './quadro';
import { RecursoDaEtapa } from './recurso-interativo';
import { consultasDaTela } from '../../../../lib/sala/consulta';

const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 20, margin: '16px 0', maxWidth: '40rem' } as const;

export function Painel({ inicial }: { inicial: EstadoAula }) {
  const [e, setE] = useState(inicial);
  // Falha ao ler: fica o último conteúdo e esta frase avisa. Nunca vira "sem atividade".
  const [semLeitura, setSemLeitura] = useState((inicial.etapaIndisponivel || inicial.atividadeIndisponivel) ?? false);
  const [entrada, entrar, entrando] = useActionState((antes: EstadoAula, dados: FormData) => entrarNaAula(antes, dados).catch(() => ({ ...antes, erro: 'Não foi possível conectar. Digite a senha novamente.' })), inicial);
  const [, comecar] = useTransition();
  useEffect(() => { if (entrada !== inicial) setE(entrada); }, [entrada, inicial]);
  // A aula pode acabar sem o aluno fazer nada: confere a cada 10 s (espalhado; pausa com a aba oculta; espera crescente na falha).
  useEffect(() => consultasDaTela(10000, (vigente) => new Promise<boolean>((fim) => comecar(async () => {
    let ok = false;
    try {
      const r = await lerEstado().catch(() => ({} as EstadoAula));
      if (!vigente()) return;
      if (!r.situacao) { setSemLeitura(true); return; }
      setE((v) => ({ ...r, erro: r.erro ?? v.erro, etapa: r.etapaIndisponivel ? v.etapa : r.etapa, atividade: r.atividadeIndisponivel ? v.atividade : r.atividade }));
      ok = !(r.etapaIndisponivel || r.atividadeIndisponivel);
      setSemLeitura(!ok);
    } finally { fim(ok); }
  }))), []);

  const quadro = useQuadroAluno(e.situacao === 'na_aula');
  const erroRef = useFocoErro(e.erro, entrada);
  if (e.situacao === 'na_aula') {
    return (
      <section style={caixa} aria-labelledby="na-aula">
        <h2 id="na-aula">Você está na aula</h2>
        {e.mesa && <p>Mesa {e.mesa}.</p>}
        {e.etapa && (
          <article aria-labelledby="etapa-titulo" data-testid="etapa-da-aula" style={{ borderTop: '1px solid var(--linha)', marginTop: 12, paddingTop: 12 }}>
            <h3 id="etapa-titulo" style={{ margin: '0 0 4px' }}>{e.etapa.titulo}</h3>
            <p>{e.etapa.minutos} min</p>
            {e.etapa.recado && <p style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{e.etapa.recado}</p>}
            {e.etapa.recurso && <RecursoDaEtapa recurso={e.etapa.recurso} />}
          </article>
        )}
        {e.atividade && <AtividadeDaMesa key={e.atividade.id} atividade={e.atividade} /> }
        <QuadroDoAlunoVista quadro={quadro} />
        <div role="status" aria-live="polite">
          {semLeitura && <p data-testid="sem-leitura">Não deu para atualizar a atividade agora. Tentando de novo.</p>}
        </div>
        <button type="button" className="secundario" onClick={() => comecar(async () => setE(await sairDaAula()))}>Sair da aula</button>
        {e.erro && <p ref={erroRef} tabIndex={-1} role="alert">{e.erro}</p>}
      </section>
    );
  }
  return (
    <section style={caixa} aria-labelledby="entrar">
      <h2 id="entrar">Entrar na aula</h2>
      {e.situacao === 'sem_aula' && <p>Nenhuma aula aberta agora. Espere o professor.</p>}
      <form action={entrar} onSubmit={enviarSemLimpar(entrar, ['senha'])}>
        <label htmlFor="senha">Senha da turma</label>{' '}
        <CampoAluno id="senha" name="senha" onChange={(evento) => { evento.currentTarget.value = evento.currentTarget.value.toUpperCase(); }} maxLength={6} required aria-describedby="dica" />
        <p id="dica">6 letras e números. O professor mostra na lousa.</p>
        <button type="submit" disabled={entrando}>{entrando ? 'Entrando…' : 'Entrar'}</button>
      </form>
      {e.erro && <p ref={erroRef} tabIndex={-1} role="alert">{e.erro}</p>}
    </section>
  );
}
