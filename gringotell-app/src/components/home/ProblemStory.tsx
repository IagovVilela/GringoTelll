"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { SceneMedia } from "@/components/SceneMedia";
import { useMediaQuery } from "@/components/useMediaQuery";
import type { Scene } from "@/lib/media";

export type Problem = {
  key: string;
  title: string;
  text: string;
  scene: Scene;
  link: { href: string; label: string } | null;
};

/**
 * Desktop: the picture stays put and changes with the problem being read.
 * Phone: each problem carries its own picture.
 */
export function ProblemStory({ problems }: { problems: Problem[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const isStacked = useMediaQuery("(min-width: 1000px)", true);

  useEffect(() => {
    const articles = [...(root.current?.querySelectorAll("article") ?? [])];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(articles.indexOf(entry.target as HTMLElement));
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    articles.forEach((article) => observer.observe(article));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={root} className="gt-story">
      {problems.map((problem, index) => (
        <Fragment key={problem.key}>
          <div className={`gt-story-scene ${index === active ? "is-active" : ""}`}>
            <SceneMedia
              scene={problem.scene}
              active={!isStacked || index === active}
              sizes="(min-width: 1000px) 560px, 100vw"
            />
          </div>
          <article>
            <h3 className="gt-h2">{problem.title}</h3>
            <p className="gt-lead mt-4 max-w-[44ch]">{problem.text}</p>
            {problem.link && (
              <Link href={problem.link.href} className="gt-link mt-4">
                {problem.link.label}
              </Link>
            )}
          </article>
        </Fragment>
      ))}
    </div>
  );
}
