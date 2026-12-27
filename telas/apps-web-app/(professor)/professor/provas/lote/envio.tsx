'use client';
import { useFocoErro } from '../../../../../components/envio-formulario';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { descreverFolha } from './pagina';
import { LIMITES } from '../../../../../lib/professor/lote/validar';
import { analisarCinza, somarEnvios, type DiagnosticoFoto, type ResultadoEnvioOk } from './foto';

type Recusa = { nome: string; motivo: string };
type Resposta =
  | { estado: 'indisponivel'; recusas: Recusa[] }
  | { estado: 'recusado'; erro: string; recusas: Recusa[] }
  | { estado: 'ok'; reenvio: boolean; paginas: number; lidas: number; duplicadas: number; escritas?: { lidas: number; manuais: number; motivos: Record<string, number> }; ausenciasLidas?: number; fila: { arquivo: string; motivo: string }[]; recusas: Recusa[] };

type Foto = {
  id: string;
  nome: string;
  blob: Blob;
  url: string;
  diagnostico: DiagnosticoFoto;
  enviada: boolean;
};

const MOTIVOS: Record<string, string> = {
  sem_consentimento: 'Família sem autorização de IA vigente',
  tempo_esgotado: 'O tempo da leitura pela IA acabou',
  limite_diario: 'Limite de IA da escola atingido hoje',
  limite_simultaneo: 'Muitos pedidos de IA ao mesmo tempo',
  ja_processada: 'Leitura já solicitada; confira ou digite no papel',
  indisponivel: 'A leitura pela IA não está disponível',
  sem_permissao: 'Não foi possível autorizar a leitura pela IA',
  recusado: 'A leitura pela IA foi recusada',
  qr_ilegivel: 'QR não encontrado ou ilegível',
  qr_invalido: 'QR fora do padrão da folha',
  assinatura: 'QR com assinatura inválida',
  conflito: 'Já existe outra imagem para esta página',
  aluno_fora_da_lista: 'Esse aluno não está na lista desta prova. A folha não foi usada.',
};

const ERRO_REDE = 'Sem conexão. As fotos já enviadas ficaram salvas; toque em Enviar lote para continuar de onde parou.';
const LADO_MAXIMO = 2400;
const LADO_ANALISE = 900;

/** Aplica a rotação do EXIF, reduz o lado e recodifica em JPEG: local, aparelho e data não seguem adiante. */
async function prepararFoto(arquivo: File): Promise<{ blob: Blob; diagnostico: DiagnosticoFoto }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Foto não abriu');
  }
  try {
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const largura = Math.max(1, Math.round(bitmap.width * escala));
    const altura = Math.max(1, Math.round(bitmap.height * escala));
    const tela = document.createElement('canvas');
    tela.width = largura;
    tela.height = altura;
    const desenho = tela.getContext('2d');
    if (!desenho) throw new Error('Sem tela');
    desenho.fillStyle = '#fff';
    desenho.fillRect(0, 0, largura, altura);
    desenho.drawImage(bitmap, 0, 0, largura, altura);
    const blob = await new Promise<Blob>((ok, falha) => {
      tela.toBlob(b => b ? ok(b) : falha(new Error('Sem JPEG')), 'image/jpeg', 0.9);
    });

    const escalaAnalise = Math.min(1, LADO_ANALISE / Math.max(largura, altura));
    const la = Math.max(1, Math.round(largura * escalaAnalise));
    const aa = Math.max(1, Math.round(altura * escalaAnalise));
    const pequena = document.createElement('canvas');
    pequena.width = la;
    pequena.height = aa;
    const contexto = pequena.getContext('2d', { willReadFrequently: true });
    if (!contexto) throw new Error('Sem tela');
    contexto.drawImage(bitmap, 0, 0, la, aa);
    const dados = contexto.getImageData(0, 0, la, aa).data;
    const cinza = new Uint8Array(la * aa);
    for (let i = 0, p = 0; i < dados.length; i += 4, p++) {
      cinza[p] = Math.round((dados[i]! * 299 + dados[i + 1]! * 587 + dados[i + 2]! * 114) / 1000);
    }
    return { blob, diagnostico: analisarCinza(cinza, la, aa) };
  } finally {
    bitmap.close();
  }
}

async function enviarParte(arquivos: File[], origem: 'scanner' | 'foto'):
  Promise<{ ok: true; dados: Resposta } | { ok: false; erro: string }> {
  const corpo = new FormData();
  corpo.set('origem', origem);
  for (const arquivo of arquivos) corpo.append('arquivos', arquivo, arquivo.name);
  try {
    const r = await fetch('/api/professor/provas/lote', { method: 'POST', body: corpo });
    const dados = await r.json().catch(() => null);
    if (!r.ok || !dados) return { ok: false, erro: dados?.erro ?? 'Não foi possível enviar. Tente de novo.' };
    return { ok: true, dados: dados as Resposta };
  } catch {
    return { ok: false, erro: ERRO_REDE };
  }
}

export function Envio() {
  const campo = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const refazendo = useRef<number | null>(null);
  const sequencia = useRef(0);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [resposta, setResposta] = useState<Resposta | null>(null);
  const [origem, setOrigem] = useState<'scanner' | 'foto'>('scanner');
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [processando, setProcessando] = useState(false);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number } | null>(null);
  const [concluido, setConcluido] = useState(false);
  const [avisosFotos, setAvisosFotos] = useState(0);
  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;

  useEffect(() => () => { for (const foto of fotosRef.current) URL.revokeObjectURL(foto.url); }, []);

  const erroRef = useFocoErro<HTMLDivElement>(!enviando && (erro || (resposta && resposta.estado !== 'ok')), resposta);

  async function fotografar(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) { refazendo.current = null; return; }
    const comuns = Array.from(campo.current?.files ?? []);
    const total = fotos.length + comuns.length;
    if (total >= LIMITES.arquivos) { setErro(`Envie até ${LIMITES.arquivos} arquivos por vez.`); return; }
    const bytes = comuns.reduce((n, a) => n + a.size, 0) + fotos.reduce((n, f) => n + f.blob.size, 0);
    if (bytes + arquivo.size > LIMITES.bytesTotal) { setErro('O envio passa de 60 MB. Divida em lotes menores.'); return; }
    setProcessando(true);
    setErro('');
    setResposta(null);
    try {
      const { blob, diagnostico } = await prepararFoto(arquivo);
      const url = URL.createObjectURL(blob);
      const indice = refazendo.current;
      const fotoAtual = indice !== null ? fotos[indice] : undefined;
      if (fotoAtual) {
        URL.revokeObjectURL(fotoAtual.url);
        const copia = [...fotos];
        copia[indice!] = { ...fotoAtual, blob, url, diagnostico, enviada: false };
        setFotos(copia);
      } else {
        const numero = ++sequencia.current;
        setFotos([...fotos, { id: `${Date.now()}-${numero}`, nome: `foto-${numero}.jpg`, blob, url, diagnostico, enviada: false }]);
      }
      setOrigem('foto');
      setConcluido(false);
    } catch {
      setErro('Não foi possível abrir esta foto. Tire de novo ou envie pelo arquivo.');
    } finally {
      refazendo.current = null;
      setProcessando(false);
    }
  }

  function remover(indice: number) {
    const foto = fotos[indice];
    if (foto) URL.revokeObjectURL(foto.url);
    setFotos(fotos.filter((_, i) => i !== indice));
    setResposta(null);
    setConcluido(false);
  }

  function refazer(indice: number) {
    refazendo.current = indice;
    camera.current?.click();
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setResposta(null); setErro(''); setAvisosFotos(0);
    const comuns = Array.from(campo.current?.files ?? []);
    const baseFotos = concluido ? fotos.map(f => ({ ...f, enviada: false })) : fotos;
    const pendentes = baseFotos.filter(f => !f.enviada);
    const total = comuns.length + baseFotos.length;
    const bytes = comuns.reduce((n, a) => n + a.size, 0) + baseFotos.reduce((n, f) => n + f.blob.size, 0);
    if (!total || (!comuns.length && !pendentes.length)) { setErro('Escolha ao menos um arquivo.'); campo.current?.focus(); return; }
    if (total > LIMITES.arquivos) { setErro(`Envie até ${LIMITES.arquivos} arquivos por vez.`); return; }
    if (bytes > LIMITES.bytesTotal) { setErro('O envio passa de 60 MB. Divida em lotes menores.'); return; }

    setConcluido(false);
    setEnviando(true);
    const partes: ResultadoEnvioOk[] = [];
    try {
      if (comuns.length) {
        const preparados: File[] = [];
        for (const arquivo of comuns) {
          if (arquivo.type === 'image/png' || arquivo.type === 'image/jpeg') {
            const { blob } = await prepararFoto(arquivo);
            // Mantém o nome que o professor conhece; o servidor reconhece o tipo pelo conteúdo.
            preparados.push(new File([blob], arquivo.name, { type: 'image/jpeg' }));
          } else {
            preparados.push(arquivo);
          }
        }
        const r = await enviarParte(preparados, origem);
        if (!r.ok) { setErro(r.erro); return; }
        if (r.dados.estado !== 'ok') { setResposta(r.dados); return; }
        partes.push(r.dados);
      }
      let feitas = 0;
      for (const foto of pendentes) {
        setProgresso({ feitas, total: pendentes.length });
        const r = await enviarParte([new File([foto.blob], foto.nome, { type: 'image/jpeg' })], 'foto');
        if (!r.ok) { setErro(r.erro); return; }
        if (r.dados.estado !== 'ok') {
          setResposta(partes.length ? somarEnvios(partes) : r.dados);
          if (partes.length) setErro('A leitura ficou indisponível no meio do envio. As folhas já enviadas ficaram salvas; toque em Enviar lote para continuar.');
          return;
        }
        partes.push(r.dados);
        feitas++;
        setFotos(atuais => atuais.map(f => f.id === foto.id ? { ...f, enviada: true } : f));
        setProgresso({ feitas, total: pendentes.length });
      }
      setResposta(somarEnvios(partes));
      setConcluido(true);
      setAvisosFotos(baseFotos.filter(f => f.diagnostico.revisar).length);
    } catch {
      setErro('Não foi possível abrir uma das imagens. Escolha um PNG ou JPEG válido e tente novamente.');
    } finally {
      setEnviando(false);
      setProgresso(null);
    }
  }

  return <>
    <section aria-labelledby="fotos-titulo" className="secao">
      <h2 id="fotos-titulo">Fotografar as folhas</h2>
      <p id="ajuda-camera">Uma folha por vez. A contagem mostra o que já foi tirado; você pode refazer ou remover antes de enviar. A foto perde local e aparelho antes de sair do celular.</p>
      <button type="button" className="secundario" onClick={() => { refazendo.current = null; camera.current?.click(); }} disabled={enviando || processando || fotos.length >= LIMITES.arquivos}>
        {processando ? 'Conferindo a foto…' : 'Fotografar folha'}
      </button>
      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={fotografar} hidden aria-label="Escolher foto da folha" />
      <p role="status">{fotos.length === 1 ? '1 folha fotografada.' : `${fotos.length} folhas fotografadas.`}</p>
      {processando && <p>Conferindo brilho, foco e os quatro marcadores…</p>}
      {fotos.length > 0 && <ul aria-label="Fotos tiradas">
        {fotos.map((foto, i) => <li key={foto.id}>
          <img src={foto.url} alt={`Foto da folha ${i + 1}`} width={120} style={{ maxWidth: '100%', height: 'auto', border: '1px solid var(--linha)', borderRadius: 'var(--raio)' }} />
          {foto.diagnostico.revisar
            ? <div role="status"><p>Esta foto tem um aviso:</p><ul>{foto.diagnostico.instrucoes.map(texto => <li key={texto}>{texto}</li>)}</ul>
              <p>Você pode enviar assim; esta folha vai para a revisão do professor.</p></div>
            : <p>Foto boa. Pronta para enviar.</p>}
          <button type="button" className="secundario" onClick={() => refazer(i)} disabled={enviando || processando || foto.enviada}>Refazer</button>{' '}
          <button type="button" className="secundario" onClick={() => remover(i)} disabled={enviando || processando || foto.enviada}>Remover</button>
          {foto.enviada && <p>Esta foto já foi enviada.</p>}
        </li>)}
      </ul>}
    </section>

    <form method="post" onSubmit={enviar} aria-busy={enviando}>
      <p><label htmlFor="arquivos">Arquivos (PDF, PNG ou JPEG)</label>
        <input id="arquivos" ref={campo} name="arquivos" type="file" multiple accept="application/pdf,image/png,image/jpeg" aria-describedby="ajuda-arquivos" /></p>
      <p id="ajuda-arquivos">As imagens perdem local e aparelho antes do envio. Até 50 arquivos, 30 MB cada, 60 MB no total e 200 páginas. As folhas ficam no servidor. Com autorização da família, só a caixa de resposta é enviada à IA.</p>
      <p><label htmlFor="origem">Origem das folhas</label>
        <select id="origem" name="origem" value={origem} onChange={e => setOrigem(e.target.value === 'foto' ? 'foto' : 'scanner')}><option value="scanner">Scanner</option><option value="foto">Foto</option></select></p>
      <button type="submit" disabled={enviando || processando}>{enviando ? 'Enviando…' : 'Enviar lote'}</button>
    </form>
    <div aria-live="polite" role="status">{enviando && <p>{progresso ? `Enviando foto ${Math.min(progresso.feitas + 1, progresso.total)} de ${progresso.total}…` : 'Processando o lote…'}</p>}</div>
    {erro && <div ref={erroRef} tabIndex={-1} role="alert"><h2>Não foi possível enviar</h2><p>{erro}</p></div>}
    {resposta && <div ref={!erro ? erroRef : undefined} tabIndex={-1}><Resultado r={resposta} avisosFotos={avisosFotos} /></div>}
  </>;
}

function Resultado({ r, avisosFotos }: { r: Resposta; avisosFotos: number }) {
  return <section aria-label="Resultado do envio">
    {r.estado === 'indisponivel' && <div role="alert"><h2>Leitura indisponível</h2>
      <p>O serviço de leitura não está configurado. Nada foi gravado. Os arquivos continuam selecionados: envie de novo quando o serviço voltar.</p></div>}
    {r.estado === 'recusado' && <div role="alert"><h2>Envio recusado</h2><p>{r.erro}</p></div>}
    {r.estado === 'ok' && <>
      <h2>{r.reenvio ? 'Este lote já tinha sido enviado' : 'Lote processado'}</h2>
      <ul>
        <li>{r.paginas} página(s) no lote</li>
        <li>{r.lidas} folha(s) nova(s) identificada(s)</li>
        <li>{r.duplicadas} folha(s) repetida(s), sem duplicar</li>
        <li>{r.fila.length} página(s) para identificar na revisão</li>
      </ul>
      {avisosFotos > 0 && <p>{avisosFotos} foto(s) com aviso foram para a revisão do professor; nenhuma nota foi publicada.</p>}
      {r.ausenciasLidas ? <p>{r.ausenciasLidas} aluno(s) marcado(s) como ausente tiveram a folha lida. A marca de ausente caiu.</p> : null}
      {r.escritas && <><p>{r.escritas.lidas} resposta(s) escrita(s) lida(s) pela IA. {r.escritas.manuais} para digitar.</p>
        <ul>{Object.entries(r.escritas.motivos).map(([m, n]) => <li key={m}>{n}: {MOTIVOS[m] ?? MOTIVOS.indisponivel}</li>)}</ul></>}
      {r.fila.length > 0 && <><h3>O que falhou e por quê</h3>
        <ul>{r.fila.map((f, i) => <li key={`${f.arquivo}-${i}`}>{descreverFolha(f.arquivo)}: {MOTIVOS[f.motivo] ?? f.motivo}</li>)}</ul>
        <p>Folha sem QR legível? Escolha o aluno e digite as respostas dele.</p>
        <p><a href="/professor/provas/lote/sem-folha">Ver alunos sem folha lida</a></p></>}
      {r.fila.length === 0 && <p><a href="/professor/provas/lote/sem-folha">Ver alunos sem folha lida</a></p>}
      <p>As notas só mudam quando você confirma na revisão.</p>
      <p><a href="/professor/provas">Abrir a fila de revisão</a></p>
    </>}
    {r.recusas.length > 0 && <><h3>Arquivos não aceitos</h3>
      <ul>{r.recusas.map((f, i) => <li key={`${f.nome}-${i}`}>{f.nome}: {f.motivo}</li>)}</ul></>}
  </section>;
}
