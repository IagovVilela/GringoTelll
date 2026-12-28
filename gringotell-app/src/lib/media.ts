export type Scene = {
  poster: string;
  /** Muted files: `wide` for desktop, `small` for phones. */
  video?: { wide: string; small: string };
  altEn: string;
  altPt: string;
  /** Where the people are, so a tighter crop keeps them in frame. */
  position: string;
};

/**
 * Illustrative brand media, generated for GringoTell. The people are not real specialists or clients:
 * never use these as a profile photo, next to a named person, or as a testimonial.
 */
export const SCENES = {
  arrival: {
    poster: "/media/arrival.webp",
    video: { wide: "/media/arrival.mp4", small: "/media/arrival-small.mp4" },
    altEn: "Two people with a suitcase check a phone on the Ipanema promenade",
    altPt: "Duas pessoas com uma mala olham o celular no calçadão de Ipanema",
    position: "64% 50%",
  },
  paperwork: {
    poster: "/media/paperwork.webp",
    altEn: "Two people go through papers and a passport at a table",
    altPt: "Duas pessoas conferem papéis e um passaporte à mesa",
    position: "42% 50%",
  },
  health: {
    poster: "/media/health.webp",
    video: { wide: "/media/health.mp4", small: "/media/health-small.mp4" },
    altEn: "Two people read a document together at a clinic desk",
    altPt: "Duas pessoas leem um documento juntas no balcão de uma clínica",
    position: "82% 50%",
  },
  housing: {
    poster: "/media/housing.webp",
    video: { wide: "/media/housing.mp4", small: "/media/housing-small.mp4" },
    altEn: "A couple receives keys in an apartment overlooking Sugarloaf",
    altPt: "Um casal recebe chaves em um apartamento com vista para o Pão de Açúcar",
    position: "55% 50%",
  },
} satisfies Record<string, Scene>;

const PACKAGE_SCENES: Record<string, Scene> = {
  "first-3-days": SCENES.paperwork,
  "first-30-days": SCENES.housing,
  "health-setup": SCENES.health,
};

export function packageScene(slug: string): Scene | null {
  return PACKAGE_SCENES[slug] ?? null;
}

const PLAYBOOK_SCENES: Record<string, Scene> = {
  "get-cpf-brazil": SCENES.paperwork,
  "open-bank-account": SCENES.paperwork,
  "rnm-federal-police": SCENES.paperwork,
  "carteira-trabalho": SCENES.paperwork,
  "book-doctor-rio": SCENES.health,
  "health-insurance-brazil": SCENES.health,
  "alugar-apartamento-rio": SCENES.housing,
};

/** Only guides whose subject the picture really shows get a cover. */
export function playbookScene(slug: string): Scene | null {
  return PLAYBOOK_SCENES[slug] ?? null;
}

/** Same name on the card and on the detail page, so the picture travels between them. */
export function packageSceneName(slug: string): string {
  return `package-scene-${slug}`;
}
