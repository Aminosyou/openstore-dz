import { useId } from "react";

/**
 * DZ WEAR mark, as a real extruded object.
 *
 * WHY CSS 3D, NOT THREE.JS
 * The mark is a flat octagon with two cut corners and two stroked glyphs. That
 * is a prism, not a mesh: it needs no lighting rig, no loader and no 150 kB of
 * WebGL runtime to rotate around one axis. It is built here as a genuine stack
 * of layers in `preserve-3d` space — real geometry with real depth, so the
 * object parallaxes correctly against its own sides — and the GPU composites it
 * for free. A flat PNG rotated in 2D would not do this; a stack of Z-offset
 * faces does.
 *
 * The plate is a polished steel gradient, the D is ink, the Z keeps the brand
 * red. A specular band sweeps across the front face as it turns, which is what
 * sells the metal.
 *
 * Accessibility: the whole thing is decorative. The shop's name is in the
 * masthead and in the page title; the mark repeats it visually, so it carries
 * no alt text and no focus.
 */

/** How many slices make the extrusion. Enough to hide the gaps at 360px, few
 *  enough to stay under 40 composited layers. */
const LAYERS = Array.from({ length: 26 }, (_, index) => index);

export function DzLogo3D({ className }: { className?: string }) {
  const id = useId();
  const gradientId = `dz-steel-${id}`;
  const depth = 46;

  return (
    <div className={className ? `dz-logo3d ${className}` : "dz-logo3d"} aria-hidden="true">
      <div className="dz-logo3d-scene">
        <div className="dz-logo3d-spin">
          {/* The extruded body: one slice per millimetre of thickness. */}
          {LAYERS.map((index) => (
            <span
              key={index}
              className="dz-logo3d-slice"
              style={{
                transform: `translateZ(${(index / (LAYERS.length - 1) - 0.5) * depth}px)`,
              }}
            />
          ))}

          {/* Front and back faces: the actual mark, so the object reads as the
              logo from either side of the turn. */}
          <span className="dz-logo3d-face">
            <Face gradientId={gradientId} />
          </span>
          <span className="dz-logo3d-face dz-logo3d-face--back">
            <Face gradientId={gradientId} />
          </span>
        </div>
      </div>
    </div>
  );
}

/** The mark itself: octagon plate, D, Z, and the corner notch. */
function Face({ gradientId }: { gradientId: string }) {
  return (
    <svg viewBox="0 0 64 64" role="presentation" focusable="false">
      <defs>
        {/* Brushed steel: a light band, a dark band, a highlight. Vertical, so
            it reads as a rolled sheet rather than a bubble. */}
        <linearGradient id={gradientId} x1="0" y1="0" x2="0.42" y2="1">
          <stop offset="0%" stopColor="#fbfbfb" />
          <stop offset="18%" stopColor="#dcdcdc" />
          <stop offset="42%" stopColor="#9d9d9d" />
          <stop offset="58%" stopColor="#cfcfcf" />
          <stop offset="78%" stopColor="#8e8e8e" />
          <stop offset="100%" stopColor="#e6e6e6" />
        </linearGradient>
        <linearGradient id={`${gradientId}-glyph`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a2a2a" />
          <stop offset="100%" stopColor="#0a0a0a" />
        </linearGradient>
      </defs>

      <path d="M14 0H50L64 14V50L50 64H14L0 50V14Z" fill={`url(#${gradientId})`} />
      {/* A hairline rim, so the plate has an edge rather than a silhouette. */}
      <path
        d="M14 0H50L64 14V50L50 64H14L0 50V14Z"
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="1.1"
      />
      <path
        d="M15 20H23A12.5 12.5 0 0 1 23 45H15Z"
        fill="none"
        stroke={`url(#${gradientId}-glyph)`}
        strokeWidth="5.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M44 20H55L44 45H55"
        fill="none"
        stroke="#ff2d00"
        strokeWidth="5.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path d="M55 64H64V55Z" fill="#0a0a0a" />
    </svg>
  );
}
