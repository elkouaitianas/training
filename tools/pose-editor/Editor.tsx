import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactElement } from 'react';
import { cycleSeconds, poseAt, skeleton } from '../../src/animation/pose';
import { RIG } from '../../src/animation/rig';
import type { AnimationClip, Pose, Vec2 } from '../../src/domain/model/types';
import {
  SAMPLE_CLIP,
  addPose,
  animationErrors,
  deletePose,
  dragHandle,
  handles,
  parseClipJson,
  renamePose,
  setClipLimbMode,
  toClipJson,
  type Handle,
  type LimbName,
} from './editing';

const VIEW = { x: -160, y: -210, w: 320, h: 230 };
const COLORS = {
  near: '#e8ecf3',
  far: '#7a8499',
  handle: '#ff7a3d',
  handleFar: '#4aa3ff',
  ground: '#3a4252',
};
const LIMBS: { id: LimbName; name: string }[] = [
  { id: 'armN', name: 'Braccio vicino' },
  { id: 'armF', name: 'Braccio lontano' },
  { id: 'legN', name: 'Gamba vicina' },
  { id: 'legF', name: 'Gamba lontana' },
];
// Ordine di disegno: prima le maniglie del lato lontano, per ultime quelle del lato vicino
// (che nella vista laterale le coprirebbero), così tutte restano prendibili.
const DRAW_ORDER: Handle[] = [
  'elbowF',
  'wristF',
  'kneeF',
  'ankleF',
  'toeF',
  'hip',
  'shoulder',
  'head',
  'elbowN',
  'wristN',
  'kneeN',
  'ankleN',
  'toeN',
];

/** Coordinate del mondo (y verso l'alto) → SVG (y verso il basso). */
const sv = (p: Vec2): string => `${p[0]},${-p[1]}`;

function Segment({ a, b, color }: { a: Vec2; b: Vec2; color: string }): ReactElement {
  return (
    <line
      x1={a[0]}
      y1={-a[1]}
      x2={b[0]}
      y2={-b[1]}
      stroke={color}
      strokeWidth={6}
      strokeLinecap="round"
    />
  );
}

function Figure({ pose }: { pose: Pose }): ReactElement {
  const s = skeleton(pose);
  return (
    <g>
      <line x1={-VIEW.w} y1={0} x2={VIEW.w} y2={0} stroke={COLORS.ground} strokeWidth={1} />
      <polyline
        points={[s.hip, s.kneeF, s.ankleF, s.toeF].map(sv).join(' ')}
        fill="none"
        stroke={COLORS.far}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={[s.shoulder, s.elbowF, s.wristF].map(sv).join(' ')}
        fill="none"
        stroke={COLORS.far}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Segment a={s.hip} b={s.shoulder} color={COLORS.near} />
      <Segment a={s.shoulder} b={s.headC} color={COLORS.near} />
      <circle
        cx={s.headC[0]}
        cy={-s.headC[1]}
        r={RIG.headR}
        fill="#0e1116"
        stroke={COLORS.near}
        strokeWidth={4}
      />
      <polyline
        points={[s.hip, s.kneeN, s.ankleN, s.toeN].map(sv).join(' ')}
        fill="none"
        stroke={COLORS.near}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={[s.shoulder, s.elbowN, s.wristN].map(sv).join(' ')}
        fill="none"
        stroke={COLORS.near}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

const panel = { background: '#171b22', border: '1px solid #262c36', borderRadius: 8, padding: 10 };

export function Editor(): ReactElement {
  const [clip, setClip] = useState<AnimationClip>(SAMPLE_CLIP);
  const [sel, setSel] = useState<string>('up');
  const [json, setJson] = useState('');
  const [message, setMessage] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [secondsPerRep, setSecondsPerRep] = useState(3);
  const [playing, setPlaying] = useState(false);
  const [u, setU] = useState(0);
  const uRef = useRef(0);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const errors = useMemo(() => animationErrors(clip), [clip]);
  const valid = errors.length === 0;
  const names = Object.keys(clip.poses);
  const selName = clip.poses[sel] ? sel : (names[0] ?? '');
  const pose = clip.poses[selName];

  const duration = valid ? cycleSeconds(secondsPerRep, clip) : 1;
  useEffect(() => {
    if (!playing || !valid) return;
    const start = performance.now() - uRef.current * duration * 1000;
    let raf = 0;
    const tick = (now: number): void => {
      const v = ((((now - start) / 1000 / duration) % 1) + 1) % 1;
      uRef.current = v;
      setU(v);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, valid, duration]);

  const preview = useMemo(() => {
    if (!valid) return null;
    try {
      return poseAt(clip, u);
    } catch {
      return null;
    }
  }, [clip, u, valid]);

  const updatePose = (fn: (p: Pose) => Pose): void => {
    setClip((c) => {
      const cur = c.poses[selName];
      return cur ? { ...c, poses: { ...c.poses, [selName]: fn(cur) } } : c;
    });
  };

  const toWorld = (e: PointerEvent): Vec2 | null => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(m.inverse());
    return [r.x, -r.y];
  };

  const onHandleDown = (e: PointerEvent<SVGCircleElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onHandleMove = (e: PointerEvent<SVGCircleElement>, h: Handle): void => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const to = toWorld(e);
    if (to) updatePose((p) => dragHandle(p, h, to));
  };

  const doExport = (): void => {
    setJson(toClipJson(clip));
    setMessage('JSON esportato nell’area di testo.');
    setImportErrors([]);
  };
  const doCopy = (): void => {
    const text = toClipJson(clip);
    setJson(text);
    navigator.clipboard.writeText(text).then(
      () => setMessage('Copiato negli appunti.'),
      () => setMessage('Copia non riuscita: seleziona il testo e copialo a mano.'),
    );
  };
  const doImport = (): void => {
    const r = parseClipJson(json);
    setImportErrors(r.errors);
    if (r.clip) {
      setClip(r.clip);
      setSel(Object.keys(r.clip.poses)[0] ?? '');
      setMessage('Clip importata.');
    } else {
      setMessage('Importazione non riuscita.');
    }
  };

  const hs = pose ? handles(pose) : null;

  return (
    <div
      style={{
        font: '14px system-ui, sans-serif',
        color: '#e8ecf3',
        background: '#0e1116',
        minHeight: '100vh',
        padding: 12,
      }}
    >
      <h1 style={{ fontSize: 18, margin: '0 0 8px' }}>Editor di pose (solo sviluppo)</h1>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(320px, 2fr) minmax(280px, 1fr)',
          gap: 12,
        }}
      >
        <div>
          <div style={panel}>
            <svg
              ref={svgRef}
              data-testid="canvas"
              viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
              style={{ width: '100%', maxHeight: '70vh', touchAction: 'none', display: 'block' }}
              role="img"
              aria-label="Figura modificabile"
            >
              {pose && <Figure pose={pose} />}
              {pose &&
                hs &&
                DRAW_ORDER.map((h) => (
                  <circle
                    key={h}
                    data-handle={h}
                    aria-label={`Maniglia ${h}`}
                    cx={hs[h][0]}
                    cy={-hs[h][1]}
                    r={5}
                    fill={h.endsWith('F') ? COLORS.handleFar : COLORS.handle}
                    fillOpacity={0.85}
                    stroke="#111"
                    strokeWidth={1}
                    style={{ cursor: 'grab', touchAction: 'none' }}
                    onPointerDown={onHandleDown}
                    onPointerMove={(e) => onHandleMove(e, h)}
                  />
                ))}
            </svg>
          </div>
          <div style={{ ...panel, marginTop: 8 }}>
            <h2 style={{ fontSize: 14, margin: '0 0 6px' }}>Anteprima del ciclo</h2>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" disabled={!valid} onClick={() => setPlaying((v) => !v)}>
                {playing ? 'Pausa' : 'Play'}
              </button>
              <label>
                Secondi per ripetizione{' '}
                <input
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.1}
                  value={secondsPerRep}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n > 0) setSecondsPerRep(n);
                  }}
                  style={{ width: 70 }}
                />
              </label>
              <span>
                {preview
                  ? `Posa: ${preview.label}`
                  : 'Anteprima non disponibile (correggi gli errori)'}
              </span>
            </div>
            {preview && (
              <svg
                viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
                style={{ width: '100%', maxHeight: '40vh' }}
                role="img"
                aria-label="Anteprima animata"
              >
                <Figure pose={preview.pose} />
              </svg>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
          <section style={panel} aria-label="Errori">
            <h2 style={{ fontSize: 14, margin: '0 0 6px' }}>Controllo della clip</h2>
            {valid ? (
              <div data-testid="validation-ok" style={{ color: '#7bd88f' }}>
                Nessun errore.
              </div>
            ) : (
              <ul
                data-testid="validation-errors"
                style={{ color: '#ffb4a0', margin: 0, paddingLeft: 18 }}
              >
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </section>

          <section style={panel} aria-label="Pose">
            <h2 style={{ fontSize: 14, margin: '0 0 6px' }}>Pose</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {names.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === selName}
                  onClick={() => setSel(n)}
                  style={{ fontWeight: n === selName ? 700 : 400 }}
                >
                  {n}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  const r = addPose(clip, names[names.length - 1]);
                  setClip(r.clip);
                  setSel(r.name);
                }}
              >
                Aggiungi posa
              </button>
              <button
                type="button"
                disabled={!pose}
                onClick={() => {
                  const r = addPose(clip, selName);
                  setClip(r.clip);
                  setSel(r.name);
                }}
              >
                Duplica
              </button>
              <button
                type="button"
                disabled={!pose || names.length <= 1}
                onClick={() => {
                  setClip(deletePose(clip, selName));
                  setSel(names.find((n) => n !== selName) ?? '');
                }}
              >
                Elimina
              </button>
            </div>
            {pose && (
              <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>
                <label>
                  Nome (chiave){' '}
                  <input
                    key={selName}
                    defaultValue={selName}
                    aria-label="Nome della posa"
                    onBlur={(e) => {
                      const next = e.target.value.trim();
                      const c = renamePose(clip, selName, next);
                      if (c !== clip) {
                        setClip(c);
                        setSel(next);
                      } else e.target.value = selName;
                    }}
                  />
                </label>
                <label>
                  Etichetta{' '}
                  <input
                    value={pose.label}
                    aria-label="Etichetta della posa"
                    onChange={(e) => updatePose((p) => ({ ...p, label: e.target.value }))}
                  />
                </label>
              </div>
            )}
          </section>

          <section style={panel} aria-label="Arti">
            <h2 style={{ fontSize: 14, margin: '0 0 6px' }}>
              Arti (ik/fk vale per tutta la clip; bend e arc solo per la posa selezionata)
            </h2>
            {pose &&
              LIMBS.map(({ id, name }) => {
                const spec = pose[id];
                const isIk = 'ik' in spec;
                return (
                  <div
                    key={id}
                    style={{
                      display: 'flex',
                      gap: 8,
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ minWidth: 110 }}>{name}</span>
                    <select
                      aria-label={`Modalità ${name}`}
                      value={isIk ? 'ik' : 'fk'}
                      onChange={(e) =>
                        setClip(setClipLimbMode(clip, id, e.target.value === 'ik' ? 'ik' : 'fk'))
                      }
                    >
                      <option value="ik">ik</option>
                      <option value="fk">fk</option>
                    </select>
                    {'ik' in spec && (
                      <>
                        <button
                          type="button"
                          aria-label={`Bend ${name}`}
                          onClick={() =>
                            updatePose((p) => ({
                              ...p,
                              [id]: { ...spec, bend: spec.bend === 1 ? -1 : 1 },
                            }))
                          }
                        >
                          bend {spec.bend}
                        </button>
                        <label>
                          arc{' '}
                          <input
                            type="number"
                            step={1}
                            style={{ width: 60 }}
                            aria-label={`Arc ${name}`}
                            value={spec.arc ?? 0}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              if (Number.isFinite(n))
                                updatePose((p) => ({ ...p, [id]: { ...spec, arc: n } }));
                            }}
                          />
                        </label>
                      </>
                    )}
                  </div>
                );
              })}
          </section>

          <section style={panel} aria-label="Ciclo">
            <h2 style={{ fontSize: 14, margin: '0 0 6px' }}>Ciclo</h2>
            {clip.cycle.map((step, i) => (
              <div
                key={i}
                style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}
              >
                <span>{i + 1}.</span>
                <select
                  aria-label={`Posa del passo ${i + 1}`}
                  value={step.pose}
                  onChange={(e) =>
                    setClip({
                      ...clip,
                      cycle: clip.cycle.map((s, j) =>
                        j === i ? { ...s, pose: e.target.value } : s,
                      ),
                    })
                  }
                >
                  {!names.includes(step.pose) && (
                    <option value={step.pose}>{step.pose} (mancante)</option>
                  )}
                  {names.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <label>
                  hold{' '}
                  <input
                    type="number"
                    min={0}
                    max={0.99}
                    step={0.01}
                    style={{ width: 64 }}
                    aria-label={`Hold del passo ${i + 1}`}
                    value={step.hold}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n))
                        setClip({
                          ...clip,
                          cycle: clip.cycle.map((s, j) => (j === i ? { ...s, hold: n } : s)),
                        });
                    }}
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Sposta su il passo ${i + 1}`}
                  disabled={i === 0}
                  onClick={() => {
                    const c = [...clip.cycle];
                    const [a, b] = [c[i - 1], c[i]];
                    if (a && b) [c[i - 1], c[i]] = [b, a];
                    setClip({ ...clip, cycle: c });
                  }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Sposta giù il passo ${i + 1}`}
                  disabled={i === clip.cycle.length - 1}
                  onClick={() => {
                    const c = [...clip.cycle];
                    const [a, b] = [c[i], c[i + 1]];
                    if (a && b) [c[i], c[i + 1]] = [b, a];
                    setClip({ ...clip, cycle: c });
                  }}
                >
                  ↓
                </button>
                <button
                  type="button"
                  aria-label={`Rimuovi il passo ${i + 1}`}
                  onClick={() => setClip({ ...clip, cycle: clip.cycle.filter((_, j) => j !== i) })}
                >
                  ✕
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={!pose}
              onClick={() =>
                setClip({ ...clip, cycle: [...clip.cycle, { pose: selName, hold: 0 }] })
              }
            >
              Aggiungi passo (posa selezionata)
            </button>
            <div style={{ display: 'grid', gap: 4, marginTop: 8 }}>
              <label>
                Ripetizioni per ciclo{' '}
                <select
                  value={clip.repsPerCycle}
                  onChange={(e) =>
                    setClip({ ...clip, repsPerCycle: e.target.value === '2' ? 2 : 1 })
                  }
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={clip.mat}
                  onChange={(e) => setClip({ ...clip, mat: e.target.checked })}
                />{' '}
                Sul tappetino
              </label>
              <label>
                Muscoli in evidenza (separati da virgola){' '}
                <input
                  key={clip.focus.join(',')}
                  defaultValue={clip.focus.join(', ')}
                  onBlur={(e) =>
                    setClip({
                      ...clip,
                      focus: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter((s) => s !== ''),
                    })
                  }
                />
              </label>
            </div>
          </section>

          <section style={panel} aria-label="JSON">
            <h2 style={{ fontSize: 14, margin: '0 0 6px' }}>Importa / esporta JSON</h2>
            <textarea
              aria-label="JSON della clip"
              value={json}
              onChange={(e) => setJson(e.target.value)}
              rows={10}
              style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'monospace' }}
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" onClick={doExport}>
                Esporta JSON
              </button>
              <button type="button" onClick={doCopy}>
                Copia negli appunti
              </button>
              <button type="button" onClick={doImport}>
                Importa JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  setClip(SAMPLE_CLIP);
                  setSel('up');
                  setMessage('Clip di prova caricata.');
                }}
              >
                Carica clip di prova
              </button>
            </div>
            <div role="status" data-testid="message">
              {message}
            </div>
            {importErrors.length > 0 && (
              <ul
                data-testid="import-errors"
                style={{ color: '#ffb4a0', margin: 0, paddingLeft: 18 }}
              >
                {importErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
