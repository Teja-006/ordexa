import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Text } from "react-native-paper";

export function Donut({ parts, total, size = 120 }: { parts: { value: number; color: string }[]; total: number; size?: number }) {
  const stroke = 16, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const sum = parts.reduce((n, p) => n + p.value, 0);
  let used = 0;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#EEE5D6" strokeWidth={stroke} fill="none" />
        {sum > 0 && parts.map((p, i) => {
          const length = (p.value / sum) * c, offset = -used;
          used += length;
          return <Circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={p.color} strokeWidth={stroke} fill="none"
            strokeDasharray={`${length} ${c - length}`} strokeDashoffset={offset} rotation={-90} origin={`${size / 2}, ${size / 2}`} />;
        })}
      </Svg>
      <View style={{ position: "absolute", alignItems: "center" }}>
        <Text style={{ fontSize: 22, fontWeight: "700" }}>{total}</Text>
        <Text style={{ fontSize: 11 }}>Garments</Text>
      </View>
    </View>
  );
}

export function Sparkline({ values, width = 130, height = 56, color = "#B8893A" }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (values.length === 0) return <View style={{ width, height }} />;
  const data = values.length === 1 ? [values[0], values[0]] : values;
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => [(i * width) / (data.length - 1), height - 4 - (v / max) * (height - 12)]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return (
    <Svg width={width} height={height}>
      <Path d={`${line} L${width} ${height} L0 ${height} Z`} fill={color} opacity={0.15} />
      <Path d={line} stroke={color} strokeWidth={2.5} fill="none" />
    </Svg>
  );
}
