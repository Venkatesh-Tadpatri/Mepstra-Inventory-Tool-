import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { brand } from "../../theme";

export default function StockStatusDonut({ stockStatus }) {
  if (!stockStatus) return null;

  const data = [
    { name: "Available", value: stockStatus.available_value, color: brand.green },
    { name: "Shortage", value: stockStatus.shortage_value, color: brand.amber },
    { name: "Out of Stock", value: stockStatus.out_of_stock_value, color: brand.red },
  ];

  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;

  return (
    <Box>
      <Typography variant="h6" fontWeight={700} mb={1}>
        Stock Status (By Value)
      </Typography>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={65}
            outerRadius={95}
            paddingAngle={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip formatter={(value) => `Rs. ${value.toLocaleString()}`} />
          <Legend
            formatter={(value, entry) => {
              const item = data.find((d) => d.name === value);
              const pct = item ? Math.round((item.value / total) * 100) : 0;
              return `${value} (${pct}%)`;
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </Box>
  );
}
