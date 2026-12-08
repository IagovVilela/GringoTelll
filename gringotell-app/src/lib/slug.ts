export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function stepsLinesToJson(text: string): string {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return JSON.stringify(lines);
}

export function stepsJsonToLines(json: string | null | undefined): string {
  if (!json) return "";
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!Array.isArray(parsed)) return "";
    return parsed.map(String).join("\n");
  } catch {
    return "";
  }
}

export function parseStepsArray(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(String);
  } catch {
    return [];
  }
}
