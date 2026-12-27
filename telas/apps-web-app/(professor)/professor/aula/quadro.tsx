'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { criarCanalWebSocket, type CanalQuadro } from '../../../../lib/sala/quadro/canal';
import { comandos, professorInicial, reduzirProfessor, type EstadoProfessor, type EventoProfessor } from '../../../../lib/sala/quadro/estado';
import { credencialDoQuadro, quadroLigado } from './acoes';
import css from './aula.module.css';

export type QuadroDoProfessor = {
  /** `null`: ainda conferindo se o quadro está ligado nesta escola. */
  ligado: boolean | null;
  estado: EstadoProfessor;
  chamar(dispositivoId: string): void;
  devolver(): void;
};

/** Liga o professor ao canal do quadro enquanto a aula está aberta. Só um aluno (mesa) por vez. */
export function useQuadroProfessor(aulaId: string | undefined): QuadroDoProfessor {
  const [ligado, setLigado] = useState<boolean | null>(null);
  const [estado, setEstado] = useState(professorInicial);
  const ref = useRef(professorInicial);
  const canal = useRef<CanalQuadro | null>(null);

  const aplicar = useCallback((ev: EventoProfessor) => { ref.current = reduzirProfessor(ref.current, ev); setEstado(ref.current); }, []);

  useEffect(() => { let vivo = true; quadroLigado().then((v) => vivo && setLigado(v), () => vivo && setLigado(false)); return () => { vivo = false; }; }, []);

  useEffect(() => {
    if (!aulaId || !ligado) return;
    ref.current = professorInicial; setEstado(professorInicial);
    const c = criarCanalWebSocket({ credencial: async () => { const r = await credencialDoQuadro(); return r && !('erro' in r) ? r : null; } });
    canal.current = c;
    const sair = [c.aoMudarConexao((conexao) => aplicar({ tipo: 'conexao', conexao })), c.aoReceber((m) => aplicar({ tipo: 'servidor', m }))];
    return () => { sair.forEach((f) => f()); c.fechar(); canal.current = null; };
  }, [aulaId, ligado, aplicar]);

  const pedir = useCallback((ev: EventoProfessor) => {
    const cmds = comandos(ref.current, ev);
    const c = canal.current;
    if (!c || ref.current.conexao !== 'conectado') { aplicar({ tipo: 'servidor', m: { tipo: 'erro', codigo: 'sem-rede', mensagem: '' } }); return; }
    // Aplica o evento primeiro: a resposta do servidor pode chegar logo depois do envio.
    aplicar(ev);
    for (const m of cmds) c.enviar(m);
  }, [aplicar]);

  return { ligado, estado, chamar: (dispositivoId) => pedir({ tipo: 'chamar', dispositivoId }), devolver: () => pedir({ tipo: 'devolver' }) };
}

const TEXTO_CONEXAO = { conectando: 'Conectando ao quadro…', reconectando: 'Reconectando ao quadro…', fechado: 'Sem conexão com o quadro.', conectado: '' } as const;

/** Botões e destaque de uma mesa. O destaque tem texto e borda, não só cor. */
export function ChamarAoQuadro({ quadro, dispositivoId, mesa }: { quadro: QuadroDoProfessor; dispositivoId: string; mesa: number | null }) {
  const { estado } = quadro;
  const nome = mesa ? `mesa ${mesa}` : 'este aparelho';
  const aqui = estado.atual?.dispositivoId === dispositivoId ? estado.atual : null;
  if (!quadro.ligado) return null;
  return (
    <div className={css.quadroLinha}>
      {aqui && <strong className={css.noQuadro} data-testid="no-quadro">{aqui.fase === 'ativa' ? 'No quadro' : 'Chamando…'}</strong>}
      {aqui
        ? <button type="button" className="secundario" onClick={quadro.devolver} aria-label={`Devolver a ${nome}`}>Devolver</button>
        : <button type="button" disabled={estado.conexao !== 'conectado'} onClick={() => quadro.chamar(dispositivoId)} aria-label={`Chamar a ${nome} ao quadro`}>Chamar ao quadro</button>}
    </div>
  );
}

/** Estado geral do quadro: quem está nele, rede e avisos. Região de status para leitor de tela. */
export function EstadoDoQuadro({ quadro, mesaDe }: { quadro: QuadroDoProfessor; mesaDe(dispositivoId: string): string }) {
  const { estado, ligado } = quadro;
  if (ligado === null) return <p role="status">Verificando o quadro…</p>;
  if (!ligado) return <p role="status" data-testid="quadro-desligado">O quadro não está ligado nesta escola.</p>;
  return (
    <div role="status" aria-live="polite" data-testid="estado-quadro">
      <p>{estado.atual ? `${mesaDe(estado.atual.dispositivoId)}: ${estado.atual.fase === 'ativa' ? 'no quadro' : 'chamando'}.` : 'Ninguém no quadro.'}</p>
      {estado.conexao !== 'conectado' && <p className={css.aviso}>{TEXTO_CONEXAO[estado.conexao]}</p>}
      {estado.aviso && estado.conexao === 'conectado' && <p className={css.aviso}>{estado.aviso}</p>}
    </div>
  );
}
