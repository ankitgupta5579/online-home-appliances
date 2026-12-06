import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "../../utils/formatCurrency";
import { usePageTitle } from "../../utils/usePageTitle";

const SERIES_BY_RANGE = {
  "30d": [
    { label: "Wk 1", revenue: 164000, orders: 6 },
    { label: "Wk 2", revenue: 198000, orders: 7 },
    { label: "Wk 3", revenue: 152000, orders: 5 },
    { label: "Wk 4", revenue: 214000, orders: 8 },
  ],
  "90d": [
    { label: "Oct", revenue: 562000, orders: 19 },
    { label: "Nov", revenue: 648000, orders: 22 },
    { label: "Dec", revenue: 718000, orders: 25 },
  ],
  "180d": [
    { label: "Jul", revenue: 312000, orders: 11 },
    { label: "Aug", revenue: 389000, orders: 14 },
    { label: "Sep", revenue: 445000, orders: 16 },
    { label: "Oct", revenue: 562000, orders: 19 },
    { label: "Nov", revenue: 648000, orders: 22 },
    { label: "Dec", revenue: 718000, orders: 25 },
  ],
};

const CATEGORY_SALES = [
  { name: "Televisions", value: 420000 },
  { name: "Refrigerators", value: 365000 },
  { name: "Air Conditioners", value: 295000 },
  { name: "Washing Machines", value: 245000 },
  { name: "Kitchen & Small", value: 185000 },
];

const BEST_SELLING = [
  { name: "Sony Bravia 55\" TV", units: 28 },
  { name: "Bosch 8kg Washer", units: 24 },
  { name: "Daikin 1.5T AC", units: 21 },
  { name: "Samsung 253L Fridge", units: 19 },
  { name: "Bosch Dishwasher", units: 14 },
];

// Strictly from PRD Section 5.2 tokens
const CHART_PALETTE = ["#1C2430", "#8A5A2B", "#6B6F4E", "#4B1E23", "#E6E0D6"];

export default function AdminAnalytics() {
  usePageTitle("Sales Analytics");
  const [range, setRange] = useState("180d");
  const series = SERIES_BY_RANGE[range] || SERIES_BY_RANGE["180d"];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Store Performance
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Sales Analytics
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {[
            { label: "Last 30 days", value: "30d" },
            { label: "Last 90 days", value: "90d" },
            { label: "Last 6 months", value: "180d" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRange(opt.value)}
              className={`min-h-[40px] rounded-[8px] border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                range === opt.value
                  ? "border-primary bg-primary text-surface"
                  : "border-bone bg-surface text-ink hover:bg-bg"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue Chart */}
        <div className="rounded-[12px] border border-bone bg-surface p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Revenue Trend
          </h2>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <CartesianGrid stroke="#E6E0D6" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#5C5A55" fontSize={12} />
                <YAxis
                  stroke="#5C5A55"
                  fontSize={12}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(v) => [formatCurrency(v), "Revenue"]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E6E0D6",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#1C2430"
                  strokeWidth={2}
                  fill="#E6E0D6"
                  fillOpacity={0.55}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Orders Over Time */}
        <div className="rounded-[12px] border border-bone bg-surface p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Orders Over Time
          </h2>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid stroke="#E6E0D6" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#5C5A55" fontSize={12} />
                <YAxis stroke="#5C5A55" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E6E0D6",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="orders"
                  stroke="#8A5A2B"
                  strokeWidth={2.5}
                  dot={{ fill: "#8A5A2B", r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Best-Selling Products */}
        <div className="rounded-[12px] border border-bone bg-surface p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Best-Selling Appliances (Units)
          </h2>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={BEST_SELLING} layout="vertical">
                <CartesianGrid stroke="#E6E0D6" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#5C5A55" fontSize={12} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={130}
                  stroke="#5C5A55"
                  fontSize={11}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E6E0D6",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="units" fill="#6B6F4E" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Sales by Category */}
        <div className="rounded-[12px] border border-bone bg-surface p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Sales by Category
          </h2>
          <div className="mt-5 grid items-center gap-4 sm:grid-cols-2">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={CATEGORY_SALES}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {CATEGORY_SALES.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatCurrency(v)}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E6E0D6",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2.5 text-xs">
              {CATEGORY_SALES.map((cat, idx) => (
                <li key={cat.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{
                        backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                      }}
                    />
                    <span className="text-ink">{cat.name}</span>
                  </div>
                  <span className="font-semibold text-ink">
                    {formatCurrency(cat.value)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
