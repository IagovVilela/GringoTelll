import type { Locale } from "@/lib/i18n";

export type MilestoneState = "pending" | "current" | "done" | "blocked";

/** Real waiting shorter than this shows nothing. */
export const LOADING_DELAY_MS = 400;
/** After this, a wait becomes an error the visitor can act on. */
export const LOADING_TIMEOUT_MS = 15_000;

export function milestoneStateLabel(state: MilestoneState, locale: Locale): string {
  const isPt = locale === "pt";
  switch (state) {
    case "pending":
      return isPt ? "A seguir" : "Next";
    case "current":
      return isPt ? "Agora" : "Now";
    case "done":
      return isPt ? "Feito" : "Done";
    case "blocked":
      return isPt ? "Aguardando" : "Waiting";
    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}

/** The first unfinished step is the current one. */
export function stepStates(done: boolean[]): MilestoneState[] {
  const current = done.indexOf(false);
  return done.map((isDone, index) => (isDone ? "done" : index === current ? "current" : "pending"));
}

type RouteTask = { key: string; completed: boolean };

const ARRIVAL_MILESTONES = [
  { id: "arrival", en: "Arrival", pt: "Chegada", tasks: ["safety", "sim"] },
  { id: "cpf", en: "CPF", pt: "CPF", tasks: ["cpf", "rnm"] },
  { id: "bank", en: "Bank", pt: "Banco", tasks: ["bank", "pix"] },
  { id: "housing", en: "Housing", pt: "Moradia", tasks: ["housing"] },
  { id: "health", en: "Health", pt: "Saúde", tasks: ["health"] },
];

/** Our own guides say a bank account needs the CPF first. No other order is enforced. */
export function isTaskBlocked(task: RouteTask, tasks: RouteTask[]): boolean {
  return (
    task.key === "bank" &&
    !task.completed &&
    tasks.some((other) => other.key === "cpf" && !other.completed)
  );
}

/** The five milestones of the 30 days, limited to the ones the visitor chose. */
export function arrivalMilestones(tasks: RouteTask[], locale: Locale) {
  const chosen = ARRIVAL_MILESTONES.flatMap((milestone) => {
    const own = tasks.filter((task) => milestone.tasks.includes(task.key));
    if (own.length === 0) return [];
    return {
      id: milestone.id,
      label: locale === "pt" ? milestone.pt : milestone.en,
      done: own.every((task) => task.completed),
      blocked: own.some((task) => isTaskBlocked(task, tasks)),
    };
  });
  const states = stepStates(chosen.map((milestone) => milestone.done));
  return chosen.map(({ id, label, blocked }, index) => ({
    id,
    label,
    state: blocked && states[index] === "pending" ? ("blocked" as const) : states[index],
  }));
}

type Area = "home" | "packages" | "booking" | "checkout" | "access" | "account" | "guides" | "operations" | "other";

function areaOf(pathname: string): Area {
  const [first, second] = pathname.split("/").filter(Boolean);
  switch (first) {
    case undefined:
      return "home";
    case "packages":
    case "services":
      return second ? "booking" : "packages";
    case "checkout":
      return "checkout";
    case "login":
    case "register":
      return "access";
    case "bookings":
      return "account";
    case "playbooks":
    case "arrival":
      return "guides";
    case "specialist":
    case "admin":
      return "operations";
    default:
      return "other";
  }
}

/**
 * Whether going from one page to another may show the brand transition.
 * Filters, tabs, the calendar and the work areas never do.
 */
export function isEnvironmentChange(from: string, to: string): boolean {
  const origin = areaOf(from);
  const target = areaOf(to);
  if (origin === "operations" || target === "operations") return false;
  if (origin === "other" || target === "other") return false;
  return origin !== target;
}
