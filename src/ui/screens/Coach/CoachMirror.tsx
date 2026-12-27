import { BodyFigure } from '../../../animation/BodyFigure';
import { cycleSeconds } from '../../../animation/pose';
import '../../theme/level.css';
import type { MirrorProps } from './types';

/** Specchio grande (T-935): posizione e uscita dall'inquadratura. La guida è piccola. */
export function CoachMirror({
  stream,
  name,
  message,
  exercise,
  count,
  meta,
  controls,
  guideMs,
  reducedMotion,
}: MirrorProps) {
  return (
    <div className="coach-mirror l-full" data-tone="rest">
      {meta}
      <div className="coach-head">
        {count}
        <div className="coach-title">
          <div className="coach-name">{name}</div>
          <div className="coach-message" data-testid="coach-message">
            {message}
          </div>
        </div>
      </div>
      <div className="coach-view">
        <video
          className="coach-video"
          aria-label="Tu nella fotocamera"
          muted
          playsInline
          autoPlay
          ref={(video) => {
            if (video && video.srcObject !== stream) video.srcObject = stream;
          }}
        />
        <div className="coach-guide l-full">
          <BodyFigure
            clip={exercise.animation}
            phase={guideMs / 1000 / cycleSeconds(exercise.secondsPerRep, exercise.animation)}
            reducedMotion={reducedMotion}
            title={exercise.name}
          />
        </div>
      </div>
      {controls}
    </div>
  );
}
