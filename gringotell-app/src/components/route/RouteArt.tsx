/** Drawn pieces of the GringoTell route. Decorative only: every fact is repeated as text. */

/** The headline gesture: a stretch of route between two milestones. */
export function RouteGesture({ children }: { children: string }) {
  return (
    <span className="gt-gesture">
      {children}
      <svg aria-hidden="true" viewBox="0 0 120 16" preserveAspectRatio="none">
        <path
          pathLength="1"
          d="M6 11 C24 11 28 5 44 5 S66 11 80 11 S100 6 114 6"
          fill="none"
          stroke="var(--route)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

const HILL_TONES = {
  mist: ["#dbe8e8", "#c9dcdf", "#b5ced4"],
  night: ["#113f50", "#0c3341", "#072430"],
} as const;

/** Rio's outline in three planes: Corcovado, Dois Irmãos and Sugarloaf. */
export function Hills({ tone }: { tone: keyof typeof HILL_TONES }) {
  const [far, middle, near] = HILL_TONES[tone];
  return (
    <svg aria-hidden="true" className="gt-hills" viewBox="0 0 1440 330" preserveAspectRatio="xMidYMax slice">
      <path
        fill={far}
        d="M0 330V214C90 204 150 176 214 132 258 100 282 40 318 40 350 40 372 104 424 140 500 192 600 196 700 178 800 160 850 128 920 132 1010 138 1080 196 1180 192 1290 188 1360 150 1440 146V330Z"
      />
      <path
        fill={middle}
        d="M0 330V262C120 262 210 246 330 240 450 234 520 252 640 236 720 226 756 150 800 150 832 150 838 190 862 190 884 190 896 106 934 106 984 106 996 226 1080 244 1200 268 1330 236 1440 232V330Z"
      />
      <path
        fill={near}
        d="M0 330V298C160 290 300 304 460 296 640 288 800 304 960 298 1060 294 1104 286 1132 246 1152 216 1166 206 1190 206 1206 206 1212 212 1222 206 1234 122 1262 96 1294 96 1330 96 1352 168 1366 286 1392 296 1416 298 1440 298V330Z"
      />
    </svg>
  );
}
