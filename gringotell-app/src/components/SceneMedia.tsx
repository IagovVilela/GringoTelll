"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { REDUCED_MOTION, useMediaQuery } from "@/components/useMediaQuery";
import { pickLocale } from "@/lib/i18n";
import type { Scene } from "@/lib/media";

type DeviceHints = Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
  deviceMemory?: number;
};

/** Data saver, a slow connection or a weak device keeps the still picture. */
function isConstrained() {
  const { connection, deviceMemory, hardwareConcurrency } = navigator as DeviceHints;
  return (
    connection?.saveData === true ||
    /^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? "") ||
    (deviceMemory !== undefined && deviceMemory < 4) ||
    (hardwareConcurrency > 0 && hardwareConcurrency < 4)
  );
}

function subscribeNever() {
  return () => {};
}

/**
 * A still picture that turns into a silent video while it is on screen.
 * The video is not requested before that. `active` false keeps it paused, e.g. behind another scene.
 */
export function SceneMedia({
  scene,
  sizes,
  loop = false,
  active = true,
  eager = false,
  className = "",
}: {
  scene: Scene;
  sizes: string;
  loop?: boolean;
  active?: boolean;
  eager?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [shown, setShown] = useState(false);
  const [ended, setEnded] = useState(false);
  const [choice, setChoice] = useState<"play" | "pause" | null>(null);
  const reducedMotion = useMediaQuery(REDUCED_MOTION, true);
  const constrained = useSyncExternalStore(subscribeNever, isConstrained, () => true);

  const files = scene.video;
  const wanted = choice === null ? !reducedMotion && !constrained : choice === "play";
  const playing = Boolean(files) && wanted && !ended;
  const running = playing && visible && active;

  useEffect(() => {
    const element = frame.current;
    if (!element || !files) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), {
      threshold: 0.3,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [files]);

  useEffect(() => {
    if (!running || !files) return;
    const element = video.current;
    if (!element) return;
    if (!element.getAttribute("src")) {
      element.src = window.matchMedia("(min-width: 800px)").matches ? files.wide : files.small;
    }
    function start() {
      if (document.hidden || !element?.paused) return;
      // Autoplay can be refused (battery saver, for one). The still picture stays and Play is offered.
      element.play().catch((error: DOMException) => {
        if (error.name === "NotAllowedError") setChoice("pause");
      });
    }
    start();
    // Browsers may pause a silent video in a background tab without telling the page.
    document.addEventListener("visibilitychange", start);
    return () => {
      document.removeEventListener("visibilitychange", start);
      element.pause();
    };
  }, [running, files]);

  function toggle() {
    if (playing) {
      setChoice("pause");
      return;
    }
    setEnded(false);
    setChoice("play");
  }

  return (
    <div ref={frame} className={`gt-scene ${className}`}>
      <Image
        src={scene.poster}
        alt={pickLocale(locale, scene.altPt, scene.altEn)}
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        style={{ objectPosition: scene.position }}
      />
      {files && (
        <>
          <video
            ref={video}
            muted
            playsInline
            loop={loop}
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
            className={shown ? "is-shown" : ""}
            style={{ objectPosition: scene.position }}
            onPlaying={() => setShown(true)}
            onEnded={() => setEnded(true)}
          />
          <button type="button" className="gt-scene-play" onClick={toggle}>
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 12 12" fill="currentColor">
              {playing ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M2 1l9 5-9 5z" />}
            </svg>
            <span className="sr-only">
              {playing
                ? isPt
                  ? "Pausar vídeo"
                  : "Pause video"
                : isPt
                  ? "Reproduzir vídeo"
                  : "Play video"}
            </span>
          </button>
        </>
      )}
    </div>
  );
}
