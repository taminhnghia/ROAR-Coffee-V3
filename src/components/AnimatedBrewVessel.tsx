import React, { useId } from 'react';

export type BrewVesselMethod = 'phin' | 'v60' | 'espresso' | 'coldbrew';

export interface AnimatedBrewVesselProps {
  method: BrewVesselMethod;
  progressPct: number;
  running: boolean;
  finished: boolean;
  stepLabel?: string;
  targetWaterMl?: number;
  compact?: boolean;
}

export const AnimatedBrewVessel: React.FC<AnimatedBrewVesselProps> = ({
  method,
  progressPct,
  running,
  finished,
  stepLabel,
  targetWaterMl,
  compact = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, progressPct));
  const fillRatio = finished ? 0.86 : 0.08 + (clamped / 100) * 0.78;
  const liquidMaxH = 56;
  const liquidH = Math.round(liquidMaxH * fillRatio);
  const liquidY = 132 - liquidH;

  const isCold = method === 'coldbrew';
  const liquidTopColor =
    method === 'espresso'
      ? '#6B3412'
      : method === 'v60'
        ? '#8B4513'
        : isCold
          ? '#4A2511'
          : '#3D1C0A';
  const liquidBottomColor = method === 'v60' ? '#3B1808' : '#1E0D05';

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/80 dark:bg-[#0E1512]/80 ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <svg
        viewBox="0 0 150 154"
        className={compact ? 'w-[118px] h-[122px]' : 'w-[144px] h-[148px]'}
        role="img"
        aria-label={stepLabel || 'Brew extraction visualizer'}
      >
        <defs>
          <linearGradient id={`liq-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={liquidTopColor} />
            <stop offset="100%" stopColor={liquidBottomColor} />
          </linearGradient>
          <linearGradient id={`crema-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#C6A667" />
            <stop offset="50%" stopColor="#E3C482" />
            <stop offset="100%" stopColor="#A67C3D" />
          </linearGradient>
          <clipPath id={`cup-${uid}`}>
            {method === 'v60' ? (
              <path d="M 46 76 L 104 76 L 114 124 Q 114 134 102 134 L 48 134 Q 36 134 36 124 Z" />
            ) : (
              <path d="M 44 76 L 106 76 L 100 128 Q 98 134 90 134 L 60 134 Q 52 134 50 128 Z" />
            )}
          </clipPath>
        </defs>

        {/* Subtle warm halo when finished */}
        {finished && (
          <circle cx="75" cy="96" r="52" fill="#C6A667" opacity="0.14">
            <animate attributeName="r" values="48;54;48" dur="2.6s" repeatCount="indefinite" />
          </circle>
        )}

        {/* Steam wisps when hot & active or finished */}
        {!isCold && (running || finished) && (
          <g stroke="#C6A667" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.65">
            <path d="M 60 22 Q 55 14 61 7">
              <animate attributeName="opacity" values="0.15;0.75;0.15" dur="2.1s" repeatCount="indefinite" />
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 3;0 -4;0 3"
                dur="2.1s"
                repeatCount="indefinite"
              />
            </path>
            <path d="M 75 18 Q 80 10 74 3">
              <animate attributeName="opacity" values="0.2;0.85;0.2" dur="2.5s" repeatCount="indefinite" />
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 2;0 -5;0 2"
                dur="2.5s"
                repeatCount="indefinite"
              />
            </path>
            <path d="M 90 22 Q 86 14 91 7">
              <animate attributeName="opacity" values="0.15;0.7;0.15" dur="1.9s" repeatCount="indefinite" />
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 3;0 -4;0 3"
                dur="1.9s"
                repeatCount="indefinite"
              />
            </path>
          </g>
        )}

        {/* Top Brewer Silhouette */}
        {method === 'phin' && (
          <g>
            {/* Phin lid knob + lid */}
            <circle cx="75" cy="27" r="3" fill="#C6A667" />
            <rect x="47" y="30" width="56" height="5" rx="2.5" fill="#00552B" />
            {/* Phin chamber */}
            <path
              d="M 50 35 L 100 35 L 96 67 L 54 67 Z"
              fill="#003D25"
              stroke="#C6A667"
              strokeWidth="1.4"
            />
            {/* Phin handle */}
            <path d="M 100 41 C 110 41 110 58 98 58" fill="none" stroke="#C6A667" strokeWidth="2.2" strokeLinecap="round" />
            {/* Phin base plate resting on glass */}
            <rect x="37" y="67" width="76" height="5" rx="2.5" fill="#C6A667" />
          </g>
        )}

        {method === 'v60' && (
          <g>
            {/* V60 Glass Cone */}
            <path
              d="M 42 29 L 108 29 L 83 69 L 67 69 Z"
              fill="rgba(198,166,103,0.14)"
              stroke="#00552B"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Coffee bed inside V60 */}
            <path d="M 55 48 Q 75 53 95 48 L 83 67 L 67 67 Z" fill="#4A2511" opacity="0.9" />
            {/* V60 rim base */}
            <rect x="42" y="69" width="66" height="4.5" rx="2" fill="#00552B" />
            {/* Active pour stream into V60 */}
            {running && !finished && (
              <line x1="75" y1="14" x2="75" y2="50" stroke="#C6A667" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4 3">
                <animate attributeName="stroke-dashoffset" from="14" to="0" dur="0.55s" repeatCount="indefinite" />
              </line>
            )}
          </g>
        )}

        {method === 'espresso' && (
          <g>
            {/* Group head & portafilter */}
            <rect x="52" y="24" width="46" height="12" rx="3" fill="#202020" />
            <path d="M 48 36 L 102 36 L 96 54 L 54 54 Z" fill="#003D25" stroke="#C6A667" strokeWidth="1.5" />
            <rect x="100" y="40" width="32" height="7" rx="3.5" fill="#202020" />
            {/* Dual spouts */}
            <path d="M 65 54 L 62 63 M 85 54 L 88 63" stroke="#C6A667" strokeWidth="3" strokeLinecap="round" />
            {running && !finished && (
              <>
                <line x1="62" y1="63" x2="62" y2={Math.max(80, liquidY + 4)} stroke="#C6A667" strokeWidth="2.4" strokeLinecap="round">
                  <animate attributeName="opacity" values="0.7;1;0.7" dur="0.6s" repeatCount="indefinite" />
                </line>
                <line x1="88" y1="63" x2="88" y2={Math.max(80, liquidY + 4)} stroke="#C6A667" strokeWidth="2.4" strokeLinecap="round">
                  <animate attributeName="opacity" values="1;0.7;1" dur="0.6s" repeatCount="indefinite" />
                </line>
              </>
            )}
          </g>
        )}

        {method === 'coldbrew' && (
          <g>
            {/* Cold brew filter lid & mesh column */}
            <rect x="44" y="28" width="62" height="7" rx="3" fill="#00552B" />
            <rect
              x="60"
              y="35"
              width="30"
              height="52"
              rx="6"
              fill="rgba(74, 37, 17, 0.35)"
              stroke="#C6A667"
              strokeWidth="1.3"
              strokeDasharray="3 2"
            />
          </g>
        )}

        {/* Falling Coffee Droplets (Phin / V60 / Cold Brew) */}
        {running && !finished && method !== 'espresso' && (
          <g fill="#C6A667">
            <circle cx="75" cy="76" r="2.6">
              <animate
                attributeName="cy"
                from="74"
                to={Math.max(86, liquidY + 4)}
                dur={method === 'phin' ? '0.95s' : '0.65s'}
                repeatCount="indefinite"
              />
              <animate attributeName="opacity" values="1;0.9;0.2" dur={method === 'phin' ? '0.95s' : '0.65s'} repeatCount="indefinite" />
            </circle>
            <circle cx="75" cy="76" r="2">
              <animate
                attributeName="cy"
                from="74"
                to={Math.max(86, liquidY + 4)}
                dur={method === 'phin' ? '0.95s' : '0.65s'}
                begin="0.42s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0.9;0.85;0.15"
                dur={method === 'phin' ? '0.95s' : '0.65s'}
                begin="0.42s"
                repeatCount="indefinite"
              />
            </circle>
          </g>
        )}

        {/* Clipped Liquid Inside Glass Vessel */}
        <g clipPath={`url(#cup-${uid})`}>
          <rect
            x="30"
            y={liquidY}
            width="90"
            height={liquidH + 8}
            fill={`url(#liq-${uid})`}
            className="transition-all duration-700 ease-out"
          />
          {/* Golden Crema / Bloom Surface Band */}
          <rect
            x="30"
            y={liquidY}
            width="90"
            height={method === 'espresso' ? 7 : 4}
            fill={`url(#crema-${uid})`}
            opacity={clamped > 2 ? 0.92 : 0.45}
            className="transition-all duration-700 ease-out"
          />
          {/* Cold Brew Ice Cubes */}
          {isCold && (
            <g fill="#FFFFFF" opacity="0.32" stroke="#FFFFFF" strokeWidth="0.9">
              <rect x="52" y={Math.max(84, liquidY + 6)} width="14" height="12" rx="2.5" transform="rotate(-8 59 90)" />
              <rect x="78" y={Math.max(88, liquidY + 12)} width="13" height="11" rx="2.5" transform="rotate(10 84 93)" />
            </g>
          )}
          {/* Bloom Bubbles when running */}
          {running && !finished && (
            <g fill="#F3D79B" opacity="0.65">
              <circle cx="66" cy={liquidY + 3} r="1.6">
                <animate attributeName="r" values="1;2.2;1" dur="1.2s" repeatCount="indefinite" />
              </circle>
              <circle cx="82" cy={liquidY + 3} r="1.4">
                <animate attributeName="r" values="1.2;2.1;1.2" dur="1.5s" repeatCount="indefinite" />
              </circle>
            </g>
          )}
        </g>

        {/* Glass Vessel / Carafe Outline */}
        {method === 'v60' ? (
          <>
            <path
              d="M 46 76 L 104 76 L 114 124 Q 114 134 102 134 L 48 134 Q 36 134 36 124 Z"
              fill="none"
              stroke="currentColor"
              className="text-[#202020]/45 dark:text-[#F1EFEA]/55"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M 105 86 C 122 86 122 118 112 118"
              fill="none"
              stroke="currentColor"
              className="text-[#202020]/40 dark:text-[#F1EFEA]/50"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M 44 76 L 106 76 L 100 128 Q 98 134 90 134 L 60 134 Q 52 134 50 128 Z"
              fill="none"
              stroke="currentColor"
              className="text-[#202020]/45 dark:text-[#F1EFEA]/55"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M 104 86 C 118 86 118 114 102 116"
              fill="none"
              stroke="currentColor"
              className="text-[#202020]/40 dark:text-[#F1EFEA]/50"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Base saucer */}
        <line
          x1="34"
          y1="140"
          x2="116"
          y2="140"
          stroke="currentColor"
          className="text-[#00552B]/40 dark:text-[#C6A667]/45"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>

      <div className="text-center space-y-0.5 mt-1">
        <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
          <span>{clamped}%</span>
          {targetWaterMl ? <span>· {targetWaterMl} ml</span> : null}
        </div>
        {stepLabel && (
          <p className="text-[11px] font-medium text-[#202020]/70 dark:text-[#F1EFEA]/75 line-clamp-1 max-w-[190px]">
            {stepLabel}
          </p>
        )}
      </div>
    </div>
  );
};
