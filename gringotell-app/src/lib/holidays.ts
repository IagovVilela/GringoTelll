export type Holiday = { month: number; day: number; en: string; pt: string };

const NATIONAL: Holiday[] = [
  { month: 1, day: 1, en: "New Year's Day", pt: "Confraternização Universal" },
  { month: 4, day: 21, en: "Tiradentes", pt: "Tiradentes" },
  { month: 5, day: 1, en: "Labour Day", pt: "Dia do Trabalho" },
  { month: 9, day: 7, en: "Independence Day", pt: "Independência do Brasil" },
  { month: 10, day: 12, en: "Our Lady of Aparecida", pt: "Nossa Senhora Aparecida" },
  { month: 11, day: 2, en: "All Souls' Day", pt: "Finados" },
  { month: 11, day: 15, en: "Republic Day", pt: "Proclamação da República" },
  { month: 11, day: 20, en: "Black Consciousness Day", pt: "Dia da Consciência Negra" },
  { month: 12, day: 25, en: "Christmas", pt: "Natal" },
];

const RIO: Holiday[] = [
  { month: 1, day: 20, en: "Saint Sebastian's Day", pt: "São Sebastião" },
  { month: 4, day: 23, en: "Saint George's Day", pt: "São Jorge" },
];

export function holidayOn(month: number, day: number): Holiday | null {
  return [...NATIONAL, ...RIO].find((item) => item.month === month && item.day === day) ?? null;
}
