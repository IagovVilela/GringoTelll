import { useId } from "react";

export type LogoState = "static" | "hover" | "loading" | "success";

/**
 * The official balloon with the G, redrawn from the PNG as vectors.
 * The tail is a separate piece of the same silhouette so it can move on its own.
 *
 * Smallest size: 24px. Keep an empty margin of at least 1/8 of the size around it.
 * Pass `label` only where the name is not written beside it; otherwise it stays decorative.
 */
export function LogoGringoTell({
  size = 38,
  state = "static",
  label,
  x,
  y,
}: {
  size?: number;
  state?: LogoState;
  label?: string;
  /** Position when drawn inside another SVG. */
  x?: number;
  y?: number;
}) {
  const gradient = `gt-logo-${useId()}`;

  return (
    <svg
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      className={`gt-logo is-${state}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <defs>
        <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="150" y1="210" x2="850" y2="850">
          <stop offset="0" stopColor="#00d6d3" />
          <stop offset="0.5" stopColor="#079fe0" />
          <stop offset="1" stopColor="#0b66e4" />
        </linearGradient>
      </defs>
      <path
        className="gt-logo-tail"
        fill={`url(#${gradient})`}
        d="M89.7 798C98 804 101 812 99 826L67 972C62 1002 86 1024 116 1015L270 968C280 966 290 967 300.3 976L420 820L220 660Z"
      />
      <circle cx="512" cy="512" r="510" fill={`url(#${gradient})`} />
      <path
        className="gt-logo-g"
        fill="#fff"
        d="M766 282C774 292 774 302 763 311L693 362C681 371 667 367 657 355.6A209 209 0 1 0 703 596C707 586 703 580 692 580L526 580C510 580 500 570 500 554L500 490C500 474 510 464 526 464L820 464C840 464 851 476 851 497L851 509A335 335 0 0 1 381 821.8C372 819 364 819 354 822L224 862C210 866 201 858 204 844L231 712C233 704 231 700 228 695A340 340 0 0 1 766 282Z"
      />
    </svg>
  );
}
