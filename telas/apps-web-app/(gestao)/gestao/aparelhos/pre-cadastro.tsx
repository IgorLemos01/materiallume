'use client';
import { useActionState, useRef, useState } from 'react';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { preCadastrarAparelho, type EstadoEquipamento } from './acoes-equipamentos';
import type { Sala } from './salas-dados';

const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 20, margin: '16px 0', maxWidth: '40rem' } as const;
const semAjuda = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;

type Detector = { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type FabricaDetector = new (o: { formats: string[] }) => Detector;

export function PreCadastro({ salas }: { salas: Sala[] }) {
  const ativas = salas.filter((s) => s.ativa);
  const [estado, agir, ocupado] = useActionState(async (a: EstadoEquipamento, d: FormData) => preCadastrarAparelho(a, d).catch((): EstadoEquipamento => ({ erro: 'Não foi possível conectar. Tente novamente.' })), {} as EstadoEquipamento);
  const erroRef = useFocoErro(estado.erro, estado);
  const codigoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<'fechada' | 'aberta'>('fechada');
  const [aviso, setAviso] = useState('');

  async function lerQr() {
    const Fabrica = (globalThis as { BarcodeDetector?: FabricaDetector }).BarcodeDetector;
    if (!Fabrica || !navigator.mediaDevices?.getUserMedia) { setAviso('Este navegador não lê QR. Digite o código da etiqueta.'); return; }
    setAviso('');
    let fluxo: MediaStream | undefined;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setCamera('aberta');
      const v = videoRef.current; if (!v) return;
      v.srcObject = fluxo; await v.play();
      const detector = new Fabrica({ formats: ['qr_code'] });
      for (let i = 0; i < 300 && v.srcObject; i++) {
        const [achado] = await detector.detect(v).catch(() => []);
        if (achado) { if (codigoRef.current) codigoRef.current.value = achado.rawValue; break; }
        await new Promise((r) => setTimeout(r, 200));
      }
    } catch { setAviso('Não foi possível usar a câmera. Digite o código da etiqueta.'); }
    finally { fluxo?.getTracks().forEach((t) => t.stop()); setCamera('fechada'); }
  }

  return (
    <section style={caixa} aria-labelledby="pre">
      <h2 id="pre">Pré-cadastrar aparelho</h2>
      {ativas.length === 0 ? <p>Crie uma sala antes de pré-cadastrar.</p> : (
        <form action={agir} onSubmit={enviarSemLimpar(agir)}>
          <p><label htmlFor="pre-tipo">Papel</label>{' '}
            <select id="pre-tipo" name="tipo" required defaultValue="lousa"><option value="lousa">PC da lousa</option><option value="servidor">Servidor da escola</option></select></p>
          <p><label htmlFor="pre-sala">Sala</label>{' '}
            <select id="pre-sala" name="sala" required>{ativas.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></p>
          <p><label htmlFor="pre-serie">Número de série</label>{' '}<input id="pre-serie" name="serie" required maxLength={80} {...semAjuda} /></p>
          <p><label htmlFor="pre-modelo">Modelo (opcional)</label>{' '}<input id="pre-modelo" name="modelo" maxLength={120} {...semAjuda} /></p>
          <p><label htmlFor="pre-codigo">Código da etiqueta</label>{' '}<input id="pre-codigo" ref={codigoRef} name="codigo" required placeholder="K7P2-9XQM" {...semAjuda} />{' '}
            <button type="button" onClick={lerQr} disabled={camera === 'aberta'}>Ler QR com a câmera</button></p>
          <video ref={videoRef} muted playsInline aria-label="Câmera para ler o QR" hidden={camera === 'fechada'} style={{ maxWidth: '100%' }} />
          {aviso && <p role="status">{aviso}</p>}
          <button type="submit" disabled={ocupado}>Pré-cadastrar</button>
        </form>
      )}
      {(estado.erro ?? estado.ok) && <p ref={erroRef} tabIndex={-1} role={estado.erro ? 'alert' : 'status'}>{estado.erro ?? estado.ok}</p>}
    </section>
  );
}
