"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CHART_COLORS = [
  "#0F6E56",
  "#C4320A",
  "#BA7517",
  "#185FA5",
  "#534AB7",
  "#888780",
  "#3B6D11",
  "#993556",
];

type StatusPoint = { label: string; count: number };
type MonthPoint = { month: string; delivered: number; onTime: number };
type OtdPoint = { name: string; otd: number | null; n: number };

export function StatusDistributionChart({ data }: { data: StatusPoint[] }) {
  if (data.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-body-sm text-muted-foreground">
        No purchase orders yet to chart.
      </p>
    );
  }

  return (
    <div className="h-64 w-full px-2 py-2">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={80}
            paddingAngle={2}
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.label}
                fill={CHART_COLORS[index % CHART_COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyTrendChart({ data }: { data: MonthPoint[] }) {
  if (data.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-body-sm text-muted-foreground">
        Deliveries will appear here once POs are completed.
      </p>
    );
  }

  return (
    <div className="h-64 w-full px-2 py-2">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E4DF" />
          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip />
          <Legend />
          <Line
            type="monotone"
            dataKey="delivered"
            name="Delivered"
            stroke="#185FA5"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="onTime"
            name="On time"
            stroke="#0F6E56"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OtdBySupplierChart({ data }: { data: OtdPoint[] }) {
  const chartData = data.map((row) => ({
    name: row.name.length > 16 ? `${row.name.slice(0, 14)}…` : row.name,
    otd: row.otd ?? 0,
    n: row.n,
  }));

  if (chartData.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-body-sm text-muted-foreground">
        Complete deliveries to rank suppliers by on-time %.
      </p>
    );
  }

  return (
    <div className="h-64 w-full px-2 py-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical" margin={{ left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E4DF" />
          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} />
          <YAxis
            type="category"
            dataKey="name"
            width={100}
            tick={{ fontSize: 11 }}
          />
          <Tooltip
            formatter={(value) =>
              typeof value === "number" ? `${value.toFixed(0)}%` : String(value)
            }
          />
          <Bar dataKey="otd" name="Latest OTD %" fill="#0F6E56" radius={2} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
