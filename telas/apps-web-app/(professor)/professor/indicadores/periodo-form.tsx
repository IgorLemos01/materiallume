'use client';
import { useState } from 'react';
import { CamposPeriodo } from '../../../(gestao)/gestao/indicadores/seletor-periodo';
import type { Periodo } from '../../../(gestao)/gestao/indicadores/periodo';
export function PeriodoForm({ inicial, turma }: { inicial: Periodo; turma: string }) {
  const [periodo, setPeriodo] = useState(inicial);
  return <form method="get" action="/professor/indicadores">
    {turma && <input type="hidden" name="turma" value={turma} />}
    <CamposPeriodo periodo={periodo} onChange={setPeriodo} />
    <button type="submit">Aplicar período</button>
  </form>;
}
