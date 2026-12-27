'use client';
import { useEffect, useState } from 'react';
import { consultarAtuacoes } from './acoes';
export type Atuacao = { id: string; perfil: 'direcao' | 'coordenacao'; ocorrido_em: string; dia_escola:string; acao:string; motivo: string };
export function Atuacoes({ avaliacaoId }: { avaliacaoId: string }) {
 const [dados,setDados]=useState<Atuacao[]>([]);
 const [erro,setErro]=useState(false);
 useEffect(()=>{let ativo=true; setDados([]); setErro(false); void consultarAtuacoes(avaliacaoId).then(r=>{if(ativo){setDados(r.dados ?? []);setErro(Boolean(r.erro));}}).catch(()=>{if(ativo)setErro(true);});return()=>{ativo=false;};},[avaliacaoId]);
 if (!erro && !dados.length) return null;
 return <section aria-label="Aplicação pela gestão"><h2>Aplicação pela gestão</h2>{erro && <p role="status">Não foi possível consultar os registros da gestão.</p>}{dados.map(d=><p key={d.id}>{({digitar:'Prova aplicada',confirmar:'Nota confirmada',ausente:'Ausência registrada',corrigir:'Nota corrigida'} as Record<string,string>)[d.acao] ?? 'Atuação registrada'} pela {d.perfil === 'coordenacao' ? 'coordenação' : 'direção'} em {d.dia_escola.split('-').reverse().join('/')}. Motivo: {d.motivo}</p>)}</section>;
}
