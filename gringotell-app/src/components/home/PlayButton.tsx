export function PlayButton({
  playing,
  onToggle,
  isPt,
}: {
  playing: boolean;
  onToggle: () => void;
  isPt: boolean;
}) {
  return (
    <button type="button" className="gt-play" onClick={onToggle}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
        {playing ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M2 1l9 5-9 5z" />}
      </svg>
      {playing ? (isPt ? "Pausar" : "Pause") : isPt ? "Reproduzir" : "Play"}
    </button>
  );
}
