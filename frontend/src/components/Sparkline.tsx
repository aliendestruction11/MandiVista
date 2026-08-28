import React from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { colors } from "@/src/theme/tokens";

export function Sparkline({
  values,
  width = 150,
  height = 44,
  positive = true,
  testID,
}: {
  values: number[];
  width?: number;
  height?: number;
  positive?: boolean;
  testID?: string;
}) {
  if (!values || values.length < 2) {
    return <View testID={testID} style={{ width, height, pointerEvents: "none" }} />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = width / (values.length - 1);
  const pad = 4;

  const points = values.map((value, index) => {
    const x = index * stepX;
    const y = pad + (1 - (value - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const line = `M${points.join(" L")}`;
  const area = `${line} L${width},${height} L0,${height} Z`;
  const stroke = positive ? colors.priceUp : colors.priceDown;
  const gradientId = `grad-${positive ? "up" : "down"}`;

  return (
    // pointerEvents none: on web the SVG would otherwise swallow taps meant for the
    // card Pressable wrapping the chart.
    <Svg testID={testID} width={width} height={height} pointerEvents="none">
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={stroke} stopOpacity={0.22} />
          <Stop offset="1" stopColor={stroke} stopOpacity={0.02} />
        </LinearGradient>
      </Defs>
      <Path d={area} fill={`url(#${gradientId})`} />
      <Path d={line} stroke={stroke} strokeWidth={2} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}
