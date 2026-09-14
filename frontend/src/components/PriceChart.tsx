import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";

import { colors, fonts, radius, shadow } from "@/src/theme/tokens";

export type ChartPoint = {
  date: string;
  price?: number | null;
  arrivals?: number | null;
  min_price?: number | null;
  max_price?: number | null;
  market_name?: string | null;
  state?: string | null;
};

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;

const num = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : Math.round(v).toLocaleString("en-IN");

function shortDate(iso: string): string {
  // ISO date-only (YYYY-MM-DD) — format without timezone shifts.
  const parts = (iso || "").split("-");
  if (parts.length !== 3) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const m = Number(parts[1]) - 1;
  return `${Number(parts[2])} ${months[m] ?? ""} ${parts[0]}`;
}

/**
 * Historical line chart with an interactive tooltip. Touch (or drag across) the
 * chart to snap to the nearest observation and read its actual date, price and the
 * min–max range / reporting market from the underlying data.
 */
export function PriceChart({
  points,
  valueKey,
  width = 318,
  height = 170,
  positive = true,
  testID,
}: {
  points: ChartPoint[];
  valueKey: "price" | "arrivals";
  width?: number;
  height?: number;
  positive?: boolean;
  testID?: string;
}) {
  const [active, setActive] = useState<number | null>(null);

  const values = useMemo(
    () => points.map((p) => Number(p[valueKey] ?? 0)),
    [points, valueKey],
  );

  if (!points || points.length < 2) {
    return (
      <View testID={testID} style={{ width, height, alignItems: "center", justifyContent: "center" }}>
        <Text style={styles.empty}>Not enough history to plot yet.</Text>
      </View>
    );
  }

  const padTop = 8;
  const padBottom = 8;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = width / (values.length - 1);

  const coords = values.map((value, index) => {
    const x = index * stepX;
    const y = padTop + (1 - (value - min) / span) * (height - padTop - padBottom);
    return { x, y };
  });

  const line = `M${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" L")}`;
  const area = `${line} L${width},${height} L0,${height} Z`;
  const stroke = positive ? colors.priceUp : colors.priceDown;
  const gradientId = `pc-grad-${valueKey}-${positive ? "up" : "down"}`;

  const selectFromX = (x: number) => {
    const clamped = Math.max(0, Math.min(width, x));
    const index = Math.round(clamped / stepX);
    setActive(Math.max(0, Math.min(values.length - 1, index)));
  };

  const activePoint = active !== null ? points[active] : null;
  const activeCoord = active !== null ? coords[active] : null;

  // Keep the tooltip inside the chart width.
  const tipWidth = 150;
  let tipLeft = activeCoord ? activeCoord.x - tipWidth / 2 : 0;
  tipLeft = Math.max(0, Math.min(width - tipWidth, tipLeft));

  return (
    <View testID={testID} style={{ width, height }}>
      <Svg width={width} height={height} pointerEvents="none">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stroke} stopOpacity={0.22} />
            <Stop offset="1" stopColor={stroke} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Path d={area} fill={`url(#${gradientId})`} />
        <Path d={line} stroke={stroke} strokeWidth={2} fill="none" strokeLinejoin="round" />
        {activeCoord ? (
          <>
            <Line
              x1={activeCoord.x}
              y1={0}
              x2={activeCoord.x}
              y2={height}
              stroke={colors.textMuted}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <Circle cx={activeCoord.x} cy={activeCoord.y} r={5} fill={stroke} stroke={colors.surfaceCard} strokeWidth={2} />
          </>
        ) : null}
      </Svg>

      {/* Transparent touch layer on top of the SVG (which has pointerEvents none). */}
      <View
        testID={testID ? `${testID}-touch` : undefined}
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => selectFromX(e.nativeEvent.locationX)}
        onResponderMove={(e) => selectFromX(e.nativeEvent.locationX)}
      />

      {activePoint && activeCoord ? (
        <View testID={testID ? `${testID}-tooltip` : undefined} style={[styles.tooltip, { left: tipLeft, width: tipWidth }]}>
          <Text style={styles.tipDate}>{shortDate(activePoint.date)}</Text>
          <Text style={[styles.tipValue, { color: stroke }]}>
            {valueKey === "price" ? `${money(activePoint.price)} /qtl` : `${num(activePoint.arrivals)} bags`}
          </Text>
          {valueKey === "price" && (activePoint.min_price != null || activePoint.max_price != null) ? (
            <Text style={styles.tipMeta}>
              Range {money(activePoint.min_price)}–{money(activePoint.max_price)}
            </Text>
          ) : null}
          {activePoint.market_name ? (
            <Text style={styles.tipMeta} numberOfLines={1}>
              {activePoint.market_name}
              {activePoint.state ? `, ${activePoint.state}` : ""}
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.hint} pointerEvents="none">
          <Text style={styles.hintText}>Tap the chart to see the price on any day</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  tooltip: {
    position: "absolute",
    top: 0,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 1,
    ...shadow.card,
  },
  tipDate: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
  tipValue: { fontFamily: fonts.extrabold, fontSize: 14 },
  tipMeta: { fontFamily: fonts.regular, fontSize: 10, color: colors.textMuted },
  hint: { position: "absolute", bottom: 0, alignSelf: "center" },
  hintText: { fontFamily: fonts.regular, fontSize: 10, color: colors.textMuted },
});
