'use client';
import { periodoPadrao, rotuloPeriodo, type Periodo } from './periodo';
export function CamposPeriodo({ periodo: p, onChange }: { periodo: Periodo; onChange: (p: Periodo) => void }) {
  return <fieldset className="em-linha"><legend>Período dos indicadores</legend>
    <label>Recorte<select name="modo" value={p.modo} onChange={e => onChange(periodoPadrao(p.ano, e.target.value as Periodo['modo'], p.bimestre))}>
      <option value="ano">Ano letivo</option><option value="bimestre">Bimestre</option><option value="historico">Histórico completo</option>
    </select></label>
    {p.modo !== 'historico' && <label>Ano letivo<input name="ano" type="number" min="2000" max="2100" required value={p.ano} onChange={e => { const ano = Number(e.target.value); if (ano >= 2000 && ano <= 2100) onChange(periodoPadrao(ano, p.modo, p.bimestre)); }} /></label>}
    {p.modo === 'bimestre' && <><label>Bimestre<select name="bimestre" value={p.bimestre} onChange={e => onChange(periodoPadrao(p.ano, 'bimestre', Number(e.target.value)))}>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}º bimestre</option>)}</select></label>
      <p>As quatro faixas são sugestões. A escola pode ajustar as datas nesta tela; elas não são gravadas.</p></>}
    {p.modo !== 'historico' && <><label>Data inicial<input name="inicio" type="date" required value={p.inicio ?? ''} max={p.fim ?? undefined} onChange={e => onChange({ ...p, inicio: e.target.value })} /></label>
      <label>Data final<input name="fim" type="date" required value={p.fim ?? ''} min={p.inicio ?? undefined} onChange={e => onChange({ ...p, fim: e.target.value })} /></label></>}
    <p>Período: {rotuloPeriodo(p)} · horário de Brasília.</p>
  </fieldset>;
}
