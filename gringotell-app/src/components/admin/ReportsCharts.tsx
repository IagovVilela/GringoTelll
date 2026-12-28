"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui";

export type ReportChartData = {
  byStatus: { status: string; _count: number | { _all: number } }[];
  categoryBreakdown: {
    title: string;
    category: string;
    count: number;
    revenueCents: number;
  }[];
  cityBreakdown: { city: string; specialistName: string; count: number }[];
};

type ChartLabels = {
  chartByStatus: string;
  chartByCategory: string;
  chartByCity: string;
  chartCount: string;
  chartRevenue: string;
  noChartData: string;
};

const CHART_COLORS = [
  "#059669",
  "#10b981",
  "#34d399",
  "#047857",
  "#065f46",
  "#6ee7b7",
  "#a7f3d0",
];

function countValue(count: number | { _all: number }): number {
  return typeof count === "number" ? count : (count._all ?? 0);
}

function formatBRL(cents: number) {
  return `R$ ${(cents / 100).toFixed(2)}`;
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-64 items-center justify-center text-sm text-[var(--muted)]">
      {message}
    </div>
  );
}

export default function ReportsCharts({
  data,
  labels,
  formatCategoryLabel,
}: {
  data: ReportChartData;
  labels: ChartLabels;
  formatCategoryLabel?: (slug: string) => string;
}) {
  const statusData = useMemo(
    () =>
      data.byStatus.map((row) => ({
        name: row.status,
        value: countValue(row._count),
      })),
    [data.byStatus],
  );

  const categoryData = useMemo(() => {
    const map = new Map<string, { category: string; count: number; revenueCents: number }>();
    for (const row of data.categoryBreakdown) {
      const label = formatCategoryLabel
        ? formatCategoryLabel(row.category)
        : row.category;
      const existing = map.get(row.category);
      if (existing) {
        existing.count += row.count;
        existing.revenueCents += row.revenueCents;
      } else {
        map.set(row.category, {
          category: label,
          count: row.count,
          revenueCents: row.revenueCents,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [data.categoryBreakdown, formatCategoryLabel]);

  const cityData = useMemo(
    () =>
      data.cityBreakdown
        .map((row) => ({
          name: `${row.city} · ${row.specialistName}`,
          count: row.count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12),
    [data.cityBreakdown],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-4">
        <h3 className="mb-4 font-semibold">{labels.chartByStatus}</h3>
        {statusData.length === 0 ? (
          <EmptyChart message={labels.noChartData} />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={statusData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={({ name, percent }) =>
                  `${name} (${((percent ?? 0) * 100).toFixed(0)}%)`
                }
              >
                {statusData.map((_, index) => (
                  <Cell
                    key={`status-${index}`}
                    fill={CHART_COLORS[index % CHART_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(value) => [value, labels.chartCount]} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="mb-4 font-semibold">{labels.chartByCategory}</h3>
        {categoryData.length === 0 ? (
          <EmptyChart message={labels.noChartData} />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={categoryData} margin={{ bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => formatBRL(Number(v))}
              />
              <Tooltip
                formatter={(value, name) => {
                  if (name === labels.chartRevenue) {
                    return [formatBRL(Number(value)), name];
                  }
                  return [value, name];
                }}
              />
              <Legend />
              <Bar
                yAxisId="left"
                dataKey="count"
                name={labels.chartCount}
                fill="#059669"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                yAxisId="right"
                dataKey="revenueCents"
                name={labels.chartRevenue}
                fill="#34d399"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card className="p-4 lg:col-span-2">
        <h3 className="mb-4 font-semibold">{labels.chartByCity}</h3>
        {cityData.length === 0 ? (
          <EmptyChart message={labels.noChartData} />
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(280, cityData.length * 36)}>
            <BarChart
              data={cityData}
              layout="vertical"
              margin={{ left: 8, right: 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="name"
                width={160}
                tick={{ fontSize: 11 }}
              />
              <Tooltip formatter={(value) => [value, labels.chartCount]} />
              <Bar dataKey="count" name={labels.chartCount} fill="#059669" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
}
