'use client';
import { useEffect, useState } from 'react';
import { planosDaTurma } from './acoes';
import type { AulaVista } from './dominio';
import type { PlanoParaEscolher } from './planos';
import { situacaoDoRecurso } from '../../../../../../packages/server/src/sala/recurso';
import css from './aula.module.css';

const dia = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));

type Estado = { fase: 'carregando' } | { fase: 'ok'; planos: PlanoParaEscolher[] } | { fase: 'erro'; erro: string };

/** Dentro do formulário de abrir a aula. "Sem plano" é o padrão e sempre existe, mesmo com o banco fora do ar. */
export function EscolherPlano({ turmaId }: { turmaId: string }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' });
  const [tentativa, setTentativa] = useState(0);
  const [escolhido, setEscolhido] = useState('');
  useEffect(() => {
    let vivo = true;
    setEstado({ fase: 'carregando' });
    setEscolhido('');
    planosDaTurma(turmaId)
      .then((r) => { if (vivo) setEstado(r.erro ? { fase: 'erro', erro: r.erro } : { fase: 'ok', planos: r.planos }); })
      .catch(() => { if (vivo) setEstado({ fase: 'erro', erro: 'Os planos não carregaram. Você pode abrir a aula sem plano.' }); });
    return () => { vivo = false; };
  }, [turmaId, tentativa]);

  return (
    <fieldset className={css.plano}>
      <legend>Plano da aula</legend>
      <label className={css.opcao}>
        <input type="radio" name="planoId" value="" checked={escolhido === ''} onChange={() => setEscolhido('')} /> Sem plano
      </label>
      {estado.fase === 'ok' && estado.planos.map((p) => (
        <label key={p.planoId} className={css.opcao}>
          <input type="radio" name="planoId" value={p.planoId} checked={escolhido === p.planoId} onChange={() => setEscolhido(p.planoId)} />{' '}
          <span><strong>{p.titulo}</strong><br />Aprovado em {dia(p.aprovadoEm)} · {p.etapas} {p.etapas === 1 ? 'etapa' : 'etapas'} · {p.minutos} min</span>
        </label>
      ))}
      <div role="status" aria-live="polite">
        {estado.fase === 'carregando' && <p>Carregando planos…</p>}
        {estado.fase === 'ok' && estado.planos.length === 0 && <p>Esta turma ainda não tem plano aprovado.</p>}
        {estado.fase === 'erro' && (
          <p className={css.erro}>{estado.erro}{' '}<button type="button" onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button></p>
        )}
      </div>
    </fieldset>
  );
}

export function PlanoDaAulaVista({ aula, escolaId, marcar, marcando, exibir, exibindo }: {
  aula: AulaVista; escolaId: string; marcar: (dados: FormData) => void; marcando: boolean;
  exibir: (dados: FormData) => void; exibindo: boolean;
}) {
  const plano = aula.plano;
  // O recado é do professor: começa com o que ficou guardado e só ele muda (a releitura da aula não o apaga).
  const [recado, setRecado] = useState(aula.exibicao.recado);
  const mostrando = aula.exibicao.etapa;
  if (!plano) {
    return (
      <section className={css.cartao} aria-labelledby="plano-titulo">
        <h2 id="plano-titulo">Plano da aula</h2>
        <p role="status">{aula.planoIndisponivel ? 'O plano não carregou agora. A aula segue aberta; tente de novo em instantes.' : 'Esta aula está sem plano.'}</p>
      </section>
    );
  }
  const total = plano.etapas.reduce((t, e) => t + e.minutos, 0);
  const feitas = plano.etapas.filter((e) => e.feita).length;
  return (
    <section className={css.cartao} aria-labelledby="plano-titulo">
      <h2 id="plano-titulo">Plano da aula · {plano.titulo}</h2>
      <a style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }} href={`/api/professor/plano-offline?planoId=${plano.planoId}&versao=${plano.versao}`} download>Baixar para usar sem internet</a>
      <p><strong>Objetivo:</strong> {plano.objetivo}</p>
      <p role="status" aria-live="polite">{feitas} de {plano.etapas.length} etapas feitas · {total} min no total</p>
      <p role="status" aria-live="polite" data-testid="situacao-exibicao">
        {mostrando === null ? 'Nada na tela dos alunos.' : `Mostrando para a turma: etapa ${mostrando + 1}.`}
      </p>
      <label htmlFor="recado">Recado para a turma</label>
      <textarea id="recado" className={css.recado} value={recado} maxLength={500} rows={3} onChange={(ev) => setRecado(ev.target.value)}
        aria-describedby="recado-dica" />
      <p id="recado-dica">Os alunos veem este recado com a etapa. Até 500 caracteres: {recado.length}/500.</p>
      <ol className={css.etapas}>
        {plano.etapas.map((e) => {
          const situacao = situacaoDoRecurso(e.recurso);
          const bloqueada = situacao === 'sem_licenca';
          return (
          <li key={e.indice} data-feita={e.feita} data-mostrando={mostrando === e.indice}>
            <div className={css.linha}>
              <span><strong>{e.titulo}</strong> · {e.minutos} min</span>
              {e.feita ? <span>Feita</span> : (
                <form action={marcar}>
                  <input type="hidden" name="aulaId" value={aula.aulaId} /><input type="hidden" name="escolaId" value={escolaId} />
                  <input type="hidden" name="etapa" value={e.indice} />
                  <button className="secundario" type="submit" disabled={marcando} aria-label={`Marcar como feita: etapa ${e.indice + 1}, ${e.titulo}`}>Marcar como feita</button>
                </form>
              )}
            </div>
            <form action={exibir} className={css.exibir}>
              <input type="hidden" name="aulaId" value={aula.aulaId} /><input type="hidden" name="escolaId" value={escolaId} />
              <input type="hidden" name="recado" value={recado} />
              {mostrando === e.indice ? (
                <>
                  <input type="hidden" name="etapa" value="" />
                  <button className="secundario" type="submit" disabled={exibindo} aria-label={`Parar de mostrar: etapa ${e.indice + 1}, ${e.titulo}`}>Parar de mostrar</button>
                </>
              ) : (
                <>
                  <input type="hidden" name="etapa" value={e.indice} />
                  <button type="submit" disabled={exibindo || bloqueada} aria-describedby={bloqueada ? `recurso-${e.indice}` : undefined} aria-label={`Mostrar para a turma: etapa ${e.indice + 1}, ${e.titulo}`}>Mostrar para a turma</button>
                </>
              )}
            </form>
            {mostrando === e.indice && recado.trim() !== aula.exibicao.recado && (
              <form action={exibir} className={css.exibir}>
                <input type="hidden" name="aulaId" value={aula.aulaId} /><input type="hidden" name="escolaId" value={escolaId} />
                <input type="hidden" name="recado" value={recado} /><input type="hidden" name="etapa" value={e.indice} />
                <button type="submit" disabled={exibindo}>Atualizar o recado na tela dos alunos</button>
              </form>
            )}
            <p>{e.descricao}</p>
            {e.recurso && (
              <p id={`recurso-${e.indice}`} data-testid="recurso-da-etapa" data-situacao={situacao}>
                Recurso: <a href={e.recurso.url} target="_blank" rel="noopener noreferrer">{e.recurso.titulo}</a>
                {situacao === 'interativo' && <> · Abre na aula, no aparelho do aluno. Este recurso precisa de internet.</>}
                {situacao === 'sem_licenca' && <> · Este item não pode ir para a aula: a licença ainda não foi verificada.</>}
              </p>
            )}
          </li>
          );
        })}
      </ol>
    </section>
  );
}
