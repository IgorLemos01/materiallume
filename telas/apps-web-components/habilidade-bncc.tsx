'use client';
import { useEffect, useId, useState, type ReactNode } from 'react';
import styles from './habilidade-bncc.module.css';

/** Acima disto, a descrição abre ao tocar (teclado e leitor de tela); o código continua visível. */
export const LIMITE_DESCRICAO_CURTA = 120;
const TAMANHO_PREVIA = 100;
const CODIGO = /^(EI|EF|EM)\d{2}[A-Z]{2,3}\d{2,3}$/;

// Cache no navegador por código. O arquivo inteiro nunca é baixado: só os códigos pedidos.
const cache = new Map<string, string | null>();
const ouvintes = new Set<() => void>();
const fila = new Set<string>();
let agendado = false;

function notificar() {
  for (const ouvinte of ouvintes) ouvinte();
}

async function buscar(lista: string[]) {
  for (let inicio = 0; inicio < lista.length; inicio += 100) {
    const bloco = lista.slice(inicio, inicio + 100);
    try {
      const resposta = await fetch(`/api/bncc/descricoes?codigos=${encodeURIComponent(bloco.join(','))}`, {
        headers: { Accept: 'application/json' },
      });
      if (!resposta.ok) throw new Error('falha');
      const corpo = (await resposta.json()) as { descricoes?: Record<string, string> };
      const descricoes = corpo.descricoes ?? {};
      for (const codigo of bloco) {
        const descricao = descricoes[codigo];
        cache.set(codigo, typeof descricao === 'string' && descricao.trim() ? descricao : null);
      }
    } catch {
      // Falha de rede não é "sem descrição": fica só o código, e a próxima tela tenta de novo.
    }
  }
  notificar();
}

function agendar(codigo: string) {
  if (cache.has(codigo) || fila.has(codigo)) return;
  fila.add(codigo);
  if (agendado) return;
  agendado = true;
  queueMicrotask(() => {
    agendado = false;
    const lista = [...fila];
    fila.clear();
    void buscar(lista);
  });
}

function useDescricao(codigo: string): string | null | undefined {
  const [descricao, setDescricao] = useState<string | null | undefined>(() => {
    if (!codigo) return undefined;
    if (!CODIGO.test(codigo)) return null;
    return cache.get(codigo);
  });
  useEffect(() => {
    if (!codigo) return;
    if (!CODIGO.test(codigo)) {
      cache.set(codigo, null);
      setDescricao(null);
      return;
    }
    if (cache.has(codigo)) {
      setDescricao(cache.get(codigo));
      return;
    }
    const aoMudar = () => setDescricao(cache.get(codigo));
    ouvintes.add(aoMudar);
    agendar(codigo);
    return () => {
      ouvintes.delete(aoMudar);
    };
  }, [codigo]);
  return descricao;
}

export type HabilidadeBnccProps = {
  /** Código BNCC, como EF06MA09. Vazio/nulo não renderiza nada. */
  codigo?: string | null;
  /** Texto que fica colado no código (ex.: ": 50% de acerto"). A descrição vem depois. */
  sufixo?: ReactNode;
  /** Em gráfico, o rótulo e a descrição ficam em bloco, sem cobrir a barra. */
  bloco?: boolean;
  className?: string;
};

/**
 * Um só componente para todos os lugares onde aparece código BNCC.
 * Mostra o código e a descrição oficial; texto longo abre ao tocar, com teclado
 * e leitor de tela. Código fora da lista aparece sozinho, com o aviso de ausência.
 */
export function HabilidadeBncc({ codigo, sufixo, bloco = false, className = '' }: HabilidadeBnccProps) {
  const normalizado = (codigo ?? '').trim().toUpperCase();
  const descricao = useDescricao(normalizado);
  const id = useId();
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    setAberta(false);
  }, [normalizado]);

  if (!normalizado) return null;
  const longa = typeof descricao === 'string' && descricao.length > LIMITE_DESCRICAO_CURTA;
  const idDescricao = `${id}-descricao`;
  return (
    <span className={`${styles.habilidade} ${bloco ? styles.bloco : ''} ${className}`.trim()} data-codigo={normalizado}>
      <span className={styles.codigo}>{normalizado}</span>
      {sufixo}
      {typeof descricao === 'string' && !longa && (
        <span className={styles.descricao}>{descricao}</span>
      )}
      {longa && (
        <span className={styles.descricao}>
          <span id={idDescricao}>
            {aberta ? descricao : `${descricao.slice(0, TAMANHO_PREVIA).trimEnd()}…`}
          </span>{' '}
          <button
            type="button"
            className={styles.botao}
            aria-expanded={aberta}
            aria-controls={idDescricao}
            onClick={() => setAberta((valor) => !valor)}
          >
            {aberta ? `Ocultar descrição de ${normalizado}` : `Ver descrição completa de ${normalizado}`}
          </button>
        </span>
      )}
      {descricao === null && (
        <span className={styles.semDescricao}>sem descrição oficial nesta lista</span>
      )}
    </span>
  );
}
