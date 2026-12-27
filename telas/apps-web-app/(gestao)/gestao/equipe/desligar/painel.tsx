'use client';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { desligar } from './acoes';
import { motivos, rotuloPerfil, type Previa, type Estado } from './modelo';
import { dataCivil, mostrarData } from '../modelo';
import styles from '../equipe.module.css';
export function PainelDesligamento({ previa, substitutos }: { previa: Previa; substitutos: { id: string; nome: string }[] }) {
  const [estado, acao, pendente] = useActionState(async (anterior: Estado, form: FormData): Promise<Estado> => {
    try { return await desligar(anterior, form); }
    catch { return { mensagem: 'A resposta não chegou. Repita este mesmo pedido para consultar a confirmação.' }; }
  }, { mensagem: '' } as Estado);
  const [pedido, setPedido] = useState('');
  const [data, setData] = useState(mostrarData(previa.hoje));
  const [nome, setNome] = useState('');
  const [substituto, setSubstituto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [travado, setTravado] = useState(false);
  const aviso = useRef<HTMLParagraphElement>(null);
  useEffect(() => { setPedido(crypto.randomUUID()); }, []);
  useEffect(() => { if (estado.mensagem) aviso.current?.focus(); }, [estado]);
  const equipe = `/gestao/equipe?escola=${previa.escola}`;
  return <div className={styles.tela}><Link href={equipe}>← Equipe da escola</Link><p>{previa.escolaNome}</p><h1>{estado.sucesso ? 'Desligamento concluído' : 'Conferir desligamento'}</h1>
    <h2>{previa.nome}</h2><p>{rotuloPerfil(previa.perfil)}</p>
    {estado.mensagem && <p ref={aviso} role={estado.sucesso ? 'status' : 'alert'} tabIndex={-1}>{estado.mensagem}</p>}
    {estado.sucesso ? <section aria-label="Resultado do desligamento">
      <p>O vínculo foi removido. As lotações da pessoa foram encerradas, as aulas abertas foram fechadas e seus convites pendentes foram cancelados. As senhas e os aparelhos dessas aulas perderam a liberação.</p>
      {previa.perfil === 'professor' && <p>{substituto ? `${substitutos.find(p => p.id === substituto)?.nome ?? 'O substituto'} assume as lotações vigentes. Precisa abrir outra aula, com nova senha.` : 'Nenhum substituto foi indicado. Confira quem assume as turmas.'}</p>}
      {estado.resultadoPendente ? <p>Não foi possível atualizar a lista de turmas sem professor. Consulte a equipe antes de fazer uma nova lotação.</p> : <><h3>Turmas e componentes sem professor</h3>{estado.semProfessor?.length ? <ul>{estado.semProfessor.map((t,i) => <li key={`${t.turma}-${i}`}>{t.nome} · {t.componente}</li>)}</ul> : <p>Nenhuma das turmas e componentes conferidos ficou sem professor.</p>}</>}
      <p>Provas, notas, presenças e autoria das aulas ficam guardadas. A escola mantém o histórico. Para voltar, a pessoa precisa de um convite novo.</p>
      <p><a href={equipe}>Lotar outro professor</a></p>
    </section> : <>
      <section aria-labelledby="impacto"><h3 id="impacto">O que vai acontecer</h3>
        <p>Hoje na escola: {mostrarData(previa.hoje)}. Esta conferência pode mudar se houver novas aulas ou convites antes da confirmação.</p>
        <h4>Turmas e componentes em vigor</h4>{previa.turmas.length ? <ul>{previa.turmas.map(t => <li key={t.id}>{t.nome} · {t.componente}</li>)}</ul> : <p>Nenhuma lotação em vigor.</p>}
        <p>Aulas abertas que serão fechadas: {previa.aulasAbertas}.</p><p>Senhas de aula que perderão a validade: {previa.senhasRevogadas}.</p>{previa.chavesMestras > 0 && <p>Chaves mestras que serão revogadas: {previa.chavesMestras}.</p>}<p>Convites pendentes que serão cancelados: {previa.convitesPendentes}.</p>
        <p>Todas as lotações da pessoa nesta escola serão encerradas, inclusive as futuras. O substituto recebe apenas as vigentes hoje. O histórico fica guardado. Voltar exige convite novo.</p>
        <p>O acesso conectado cai na próxima consulta. Sem internet, a escola recebe a saída ao sincronizar; não há revogação imediata enquanto desconectada.</p>
      </section>
      <form action={acao} onSubmit={() => setTravado(true)}>
        <input type="hidden" name="vinculoId" value={previa.vinculo} /><input type="hidden" name="pedido" value={pedido} />
        <fieldset disabled={pendente} className={styles.confirmacao}><legend>Confirmar a saída</legend>
          <p><label>Data do desligamento<input name="data" value={data} readOnly={travado} onChange={e => setData(e.target.value)} required placeholder="DD/MM/AAAA" inputMode="numeric" aria-describedby="aviso-data" /></label></p>
          <p id="aviso-data">{dataCivil(data) && dataCivil(data) < previa.hoje ? 'Atenção: registros feitos depois dessa data, inclusive sem internet, serão recusados ao sincronizar.' : 'Use a data de hoje ou uma data passada. Não é possível agendar.'}</p>
          <p><label>Motivo<select name="motivo" required disabled={travado} value={motivo} onChange={e => setMotivo(e.target.value)}><option value="" disabled>Selecione o motivo</option>{Object.entries(motivos).map(([v,n]) => <option key={v} value={v}>{n}</option>)}</select></label>{travado && <input type="hidden" name="motivo" value={motivo} />}</p>
          {previa.perfil === 'professor' ? <p><label>Quem assume (opcional)<select name="substitutoId" value={substituto} disabled={travado} onChange={e => setSubstituto(e.target.value)}><option value="">Definir depois</option>{substitutos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>{travado && <input type="hidden" name="substitutoId" value={substituto} />}</p> : <input type="hidden" name="substitutoId" value="" />}
          <p>{substituto ? 'O substituto assume as turmas vigentes e abre outra aula, com nova senha.' : 'A escola cuida do histórico e define novas lotações depois da saída.'}</p>
          <p><label>Escreva o nome para confirmar<input name="confirmacao" value={nome} readOnly={travado} onChange={e => setNome(e.target.value)} required maxLength={160} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" aria-describedby="nome-confirmacao" /></label></p><p id="nome-confirmacao">Escreva exatamente: {previa.nome}</p>
          <button disabled={pendente || !pedido || !motivo || nome !== previa.nome || !dataCivil(data) || dataCivil(data) > previa.hoje}>{pendente ? 'Confirmando…' : travado ? 'Repetir o mesmo pedido' : 'Confirmar desligamento'}</button>
        </fieldset>
        {travado && <p>Os dados desta tentativa foram mantidos para repetir o pedido sem duplicar. Para conferir outra data ou motivo, volte à equipe.</p>}
        <p><Link href={equipe}>Cancelar e voltar à equipe</Link></p>
      </form>
    </>}
  </div>;
}
