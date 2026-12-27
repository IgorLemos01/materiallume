'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { criarCanalWebSocket, type CanalQuadro } from '../../../../lib/sala/quadro/canal';
import { alunoInicial, comandosAluno, podeEscrever, reduzirAluno, type EstadoAluno, type EventoAluno } from '../../../../lib/sala/quadro/estado';
import { aoMudar, aoMudarLocalmente, apagarTraco, estadoCompleto, gravarTraco, lerTracos, novoDocumento, passo2 } from '../../../../../../packages/server/src/sala/quadro/documento';
import { credencialDoQuadro, quadroLigado } from './acoes';
import css from './quadro.module.css';

export type QuadroDoAluno = {
  ligado: boolean | null;
  estado: EstadoAluno;
  doc: Y.Doc;
  aceitar(): void;
  recusar(): void;
};

/** Liga o aparelho da mesa ao canal enquanto o aluno está na aula. O documento fica aqui: sobrevive à queda de rede. */
export function useQuadroAluno(naAula: boolean): QuadroDoAluno {
  const [ligado, setLigado] = useState<boolean | null>(null);
  const [estado, setEstado] = useState(alunoInicial);
  const ref = useRef(alunoInicial);
  const canal = useRef<CanalQuadro | null>(null);
  const seq = useRef(0);
  const [doc] = useState(novoDocumento);

  const aplicar = useCallback((ev: EventoAluno) => { ref.current = reduzirAluno(ref.current, ev); setEstado(ref.current); }, []);
  const enviarYjs = useCallback((etapa: 'passo2' | 'atualizacao', dados: string) => {
    canal.current?.enviar({ tipo: 'yjs', etapa, seq: seq.current++, enviadoEm: Date.now(), dados });
  }, []);

  useEffect(() => { let vivo = true; quadroLigado().then((v) => vivo && setLigado(v), () => vivo && setLigado(false)); return () => { vivo = false; }; }, []);

  useEffect(() => {
    if (!naAula || !ligado) return;
    ref.current = alunoInicial; setEstado(alunoInicial);
    const c = criarCanalWebSocket({ credencial: async () => { const r = await credencialDoQuadro(); return r && !('erro' in r) ? r : null; } });
    canal.current = c;
    const sair = [
      c.aoMudarConexao((conexao) => aplicar({ tipo: 'conexao', conexao })),
      c.aoReceber((m) => {
        // A lousa pede o que falta (passo 1): responde com a diferença.
        if (m.tipo === 'yjs') { if (m.etapa === 'passo1' && ref.current.fase === 'no-quadro') enviarYjs('passo2', passo2(doc, m.dados)); return; }
        aplicar({ tipo: 'servidor', m });
      }),
      // Cada traço novo segue na hora. Sem rede, `enviar` devolve false e o estado inteiro vai ao voltar.
      aoMudarLocalmente(doc, (u) => { if (ref.current.fase === 'no-quadro') enviarYjs('atualizacao', u); }),
    ];
    return () => { sair.forEach((f) => f()); c.fechar(); canal.current = null; };
  }, [naAula, ligado, aplicar, doc, enviarYjs]);

  // Ao entrar no quadro e a cada volta da rede: manda tudo. Reenviar não duplica (o documento é por id de traço).
  const pronto = estado.fase === 'no-quadro' && estado.conexao === 'conectado';
  useEffect(() => { if (pronto) enviarYjs('atualizacao', estadoCompleto(doc)); }, [pronto, doc, enviarYjs]);

  const pedir = (ev: EventoAluno) => {
    const cmds = comandosAluno(ref.current, ev);
    for (const m of cmds) if (!canal.current?.enviar(m)) return;
    aplicar(ev);
  };
  return { ligado, estado, doc, aceitar: () => pedir({ tipo: 'aceitar' }), recusar: () => pedir({ tipo: 'recusar' }) };
}

/** Chamada, aviso de rede e área de escrita. A área só existe com a vez ativa. */
export function QuadroDoAlunoVista({ quadro }: { quadro: QuadroDoAluno }) {
  const { estado, ligado } = quadro;
  const titulo = useRef<HTMLHeadingElement>(null);
  const chamado = estado.fase === 'chamado';
  useEffect(() => { if (chamado) titulo.current?.focus(); }, [chamado]);
  if (!ligado) return null;
  return (
    <section className={css.quadro} aria-labelledby="quadro-aluno">
      <h3 id="quadro-aluno">Quadro</h3>
      <div role="status" aria-live="polite" data-testid="estado-quadro-aluno">
        {estado.conexao === 'reconectando' && estado.fase !== 'fora' && <p className={css.reconectando}>Reconectando… o que você escreve fica guardado.</p>}
        {estado.fase === 'fora' && estado.aviso && <p>{estado.aviso}</p>}
        {estado.fase === 'no-quadro' && <p>Você está no quadro.</p>}
      </div>
      {chamado && (
        <div className={css.chamada} data-testid="chamada-quadro">
          <h4 ref={titulo} tabIndex={-1}>O professor chamou você ao quadro</h4>
          <div className={css.botoes}>
            <button type="button" onClick={quadro.aceitar} disabled={estado.conexao !== 'conectado'}>Ir ao quadro</button>
            <button type="button" className="secundario" onClick={quadro.recusar} disabled={estado.conexao !== 'conectado'}>Agora não</button>
          </div>
        </div>
      )}
      {podeEscrever(estado) && <AreaDeEscrita doc={quadro.doc} />}
    </section>
  );
}

const LARGURA = 1000;
const ALTURA = 600;
const RAIO_BORRACHA = 24;
const COR = '#1f2937';

type P = [number, number, number];
const naBorracha = (pontos: readonly P[], x: number, y: number) => pontos.some((p) => Math.hypot(p[0] - x, p[1] - y) <= RAIO_BORRACHA);

function AreaDeEscrita({ doc }: { doc: Y.Doc }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const [ferramenta, setFerramenta] = useState<'caneta' | 'borracha'>('caneta');
  const atual = useRef<{ id: string; pontos: P[]; enviados: number } | null>(null);
  const canetaVista = useRef(0); // palma da mão: com a caneta em uso, toque do dedo na tela é ignorado por 2 s

  const desenhar = useCallback(() => {
    const c = tela.current?.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, LARGURA, ALTURA);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = COR;
    const tracar = (pontos: readonly P[], espessura: number) => {
      c.lineWidth = espessura; c.beginPath();
      pontos.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      if (pontos.length === 1) c.lineTo(pontos[0]![0] + 0.1, pontos[0]![1]);
      c.stroke();
    };
    for (const t of lerTracos(doc)) tracar(t.pontos, t.estilo.espessura);
    if (atual.current) tracar(atual.current.pontos, 4);
  }, [doc]);
  useEffect(() => { desenhar(); return aoMudar(doc, desenhar); }, [doc, desenhar]);

  const ponto = (e: React.PointerEvent): P => {
    const r = tela.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * LARGURA), Math.round(((e.clientY - r.top) / r.height) * ALTURA), e.pressure > 0 ? e.pressure : 0.5];
  };
  const salvar = () => {
    const a = atual.current;
    if (!a) return;
    gravarTraco(doc, { tipo: 'traco', id: a.id, ferramenta: 'caneta', pontos: a.pontos, estilo: { cor: COR, espessura: 4, opacidade: 1 }, apagado: false, criadoEm: new Date().toISOString() });
    a.enviados = a.pontos.length;
  };
  const apagarEm = (p: P) => { for (const t of lerTracos(doc)) if (naBorracha(t.pontos, p[0], p[1])) apagarTraco(doc, t.id); };
  const borrachaDaCaneta = (e: React.PointerEvent) => ferramenta === 'borracha' || (e.pointerType === 'pen' && (e.buttons & 32) !== 0);

  const inicio = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'pen') canetaVista.current = Date.now();
    else if (e.pointerType === 'touch' && Date.now() - canetaVista.current < 2000) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = ponto(e);
    if (borrachaDaCaneta(e)) { atual.current = { id: '', pontos: [], enviados: 0 }; apagarEm(p); return; }
    atual.current = { id: crypto.randomUUID(), pontos: [p], enviados: 0 };
    desenhar();
  };
  const meio = (e: React.PointerEvent) => {
    const a = atual.current;
    if (!a) return;
    if (e.pointerType === 'pen') canetaVista.current = Date.now();
    const p = ponto(e);
    if (!a.id) { apagarEm(p); return; }
    a.pontos.push(p);
    if (a.pontos.length - a.enviados >= 8) salvar(); // o traço aparece na lousa enquanto é feito
    else desenhar();
  };
  const fim = () => { if (atual.current?.id) salvar(); atual.current = null; desenhar(); };

  return (
    <div className={css.area}>
      <div className={css.botoes} role="group" aria-label="Ferramenta">
        <button type="button" aria-pressed={ferramenta === 'caneta'} onClick={() => setFerramenta('caneta')}>Caneta</button>
        <button type="button" aria-pressed={ferramenta === 'borracha'} onClick={() => setFerramenta('borracha')}>Borracha</button>
      </div>
      <canvas
        ref={tela} width={LARGURA} height={ALTURA} className={css.tela} data-testid="area-de-escrita"
        role="img" aria-label="Área de escrita do quadro. Escreva com o dedo ou a caneta."
        onPointerDown={inicio} onPointerMove={meio} onPointerUp={fim} onPointerCancel={fim}
      />
    </div>
  );
}
