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

const CHART_PALETTE = ["#10202D", "#C7A667", "#2E7D32", "#4A5560", "#E6E8EA"];

export default function AnalyticsChartsSection({ analytics }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Revenue Chart */}
      <div className="min-w-0 rounded-[12px] border border-border bg-white p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Paid Revenue Trend
        </h2>
        <div className="mt-5 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.series}>
              <CartesianGrid stroke="#E6E8EA" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" stroke="#4A5560" fontSize={12} />
              <YAxis
                stroke="#4A5560"
                fontSize={12}
                tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
              />
              <Tooltip
                formatter={(v) => [formatCurrency(v), "Revenue"]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E6E8EA",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#10202D"
                strokeWidth={2}
                fill="#E6E8EA"
                fillOpacity={0.55}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Orders Over Time */}
      <div className="min-w-0 rounded-[12px] border border-border bg-white p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Orders Over Time
        </h2>
        <div className="mt-5 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.series}>
              <CartesianGrid stroke="#E6E8EA" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" stroke="#4A5560" fontSize={12} />
              <YAxis stroke="#4A5560" fontSize={12} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E6E8EA",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Line
                type="monotone"
                dataKey="orders"
                stroke="#C7A667"
                strokeWidth={2.5}
                dot={{ fill: "#C7A667", r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Best-Selling Products */}
      <div className="min-w-0 rounded-[12px] border border-border bg-white p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Best-Selling Appliances (Units)
        </h2>
        {analytics.bestSelling.length === 0 ? (
          <div className="mt-5 flex h-72 items-center justify-center text-sm text-muted">
            No completed order items in this period yet.
          </div>
        ) : (
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.bestSelling} layout="vertical">
                <CartesianGrid stroke="#E6E8EA" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#4A5560" fontSize={12} allowDecimals={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={132}
                  stroke="#4A5560"
                  fontSize={11}
                  tickFormatter={(value) =>
                    typeof value === "string" && value.length > 18
                      ? `${value.slice(0, 17)}…`
                      : value
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E6E8EA",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="units" fill="#2E7D32" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Sales by Category */}
      <div className="min-w-0 rounded-[12px] border border-border bg-white p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Sales by Category
        </h2>
        {analytics.categorySales.length === 0 ? (
          <div className="mt-5 flex h-64 items-center justify-center text-sm text-muted">
            No category sales recorded in this period yet.
          </div>
        ) : (
          <div className="mt-5 grid items-center gap-4 sm:grid-cols-2">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.categorySales}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {analytics.categorySales.map((_, idx) => (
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
                      borderColor: "#E6E8EA",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2.5 text-xs">
              {analytics.categorySales.map((cat, idx) => (
                <li key={cat.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm"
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
        )}
      </div>
    </div>
  );
}
