import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "../../utils/formatCurrency";

export default function DashboardSalesChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid
          stroke="#E6E0D6"
          strokeDasharray="3 3"
          vertical={false}
        />
        <XAxis dataKey="month" stroke="#5C5A55" fontSize={12} />
        <YAxis
          stroke="#5C5A55"
          fontSize={12}
          tickFormatter={(value) => `₹${Math.round(value / 1000)}k`}
        />
        <Tooltip
          formatter={(value) => [formatCurrency(value), "Paid Revenue"]}
          contentStyle={{
            backgroundColor: "#FFFFFF",
            borderColor: "#E6E0D6",
            borderRadius: "8px",
            fontSize: "12px",
          }}
        />
        <Bar dataKey="revenue" fill="#1C2430" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
