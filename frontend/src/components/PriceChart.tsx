import React, { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";

import { colors, fonts, radius, shadow } from "@/src/theme/tokens";

export type ChartPoint = {
  date: string;
  price?: number | null;
  arrivals?: number | null;
  /** The measure the mandi counted this day's arrivals in. Absent when it never said. */
  unit?: "bags" | "quintal" | "ton" | null;
  min_price?: number | null;
  max_price?: number | null;
  market_name?: string | null;
  state?: string | null;
};

/** A sack is not a quintal, so the tooltip says which the mandi counted in. Blank when
 *  the message never said — better than calling quintals bags. */
const MEASURE: Record<string, string> = { bags: "bags", quintal: "quintals", ton: "tonnes" };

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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Round tick spacing to 1, 2, 2.5 or 5 x 10^n so axis labels read as clean numbers. */
function niceStep(rough: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(rough || 1)));
  const frac = rough / pow;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
  return nice * pow;
}

/**
 * Historical line chart, laid out like the mockup: price labels down the left, hairline
 * gridlines, month labels along the bottom and a badge on the latest price. Touch (or
 * drag across) the chart to snap to the nearest observation and read its actual date,
 * price and the min-max range / reporting market from the underlying data.
 */
export function PriceChart({
  points,
  valueKey,
  height = 170,
  positive = true,
  testID,
  unitSuffix = "/qtl",
}: {
  points: ChartPoint[];
  valueKey: "price" | "arrivals";
  /** Kept for callers that still pass it; the chart now fills its container. */
  width?: number;
  height?: number;
  positive?: boolean;
  testID?: string;
  /** "/qtl" by default; oilmeal and DOC trade per ton. */
  unitSuffix?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [outer, setOuter] = useState(0);

  const values = useMemo(
    () => points.map((p) => Number(p[valueKey] ?? 0)),
    [points, valueKey],
  );

  if (!points || points.length < 2) {
    return (
      <View testID={testID} style={{ height, alignItems: "center", justifyContent: "center" }}>
        <Text style={styles.empty}>Not enough history to plot yet.</Text>
      </View>
    );
  }

  const axisW = 36;
  const bottomH = 18;
  const padTop = 14;
  const width = Math.max(0, outer - axisW);
  const plotH = height - bottomH;

  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const step = niceStep((rawMax - rawMin || rawMax * 0.05 || 1) / 4);
  const yMin = Math.floor(rawMin / step) * step;
  const yMax = Math.max(Math.ceil(rawMax / step) * step, yMin + step);
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + step / 2; v += step) ticks.push(v);

  const yOf = (value: number) => padTop + (1 - (value - yMin) / (yMax - yMin)) * (plotH - padTop - 2);
  const stepX = width > 0 ? width / (values.length - 1) : 0;
  const coords = values.map((value, index) => ({ x: index * stepX, y: yOf(value) }));

  const line = `M${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" L")}`;
  const area = `${line} L${width},${plotH} L0,${plotH} Z`;
  const stroke = positive ? colors.priceUp : colors.priceDown;
  const gradientId = `pc-grad-${valueKey}-${positive ? "up" : "down"}`;

  // Month labels: one per distinct month, thinned so they never collide.
  const monthMarks: { x: number; label: string }[] = [];
  let lastMonth = "";
  points.forEach((point, index) => {
    const parts = (point.date || "").split("-");
    const key = `${parts[0]}-${parts[1]}`;
    if (parts.length === 3 && key !== lastMonth) {
      lastMonth = key;
      monthMarks.push({ x: index * stepX, label: MONTHS[Number(parts[1]) - 1] ?? "" });
    }
  });
  const maxMarks = Math.max(2, Math.floor(width / 56));
  const every = Math.max(1, Math.ceil(monthMarks.length / maxMarks));
  const marks = monthMarks.filter((_, index) => index % every === 0);

  const selectFromX = (x: number) => {
    if (stepX <= 0) return;
    const clamped = Math.max(0, Math.min(width, x - axisW));
    setActive(Math.max(0, Math.min(values.length - 1, Math.round(clamped / stepX))));
  };

  const activePoint = active !== null ? points[active] : null;
  const activeCoord = active !== null ? coords[active] : null;
  const last = coords[coords.length - 1];

  const tipWidth = 150;
  let tipLeft = activeCoord ? axisW + activeCoord.x - tipWidth / 2 : 0;
  tipLeft = Math.max(axisW, Math.min(axisW + width - tipWidth, tipLeft));

  const fmtTick = (v: number) => Math.round(v).toLocaleString("en-IN");
  const badge = money(values[values.length - 1]);

  return (
    <View testID={testID} style={{ height }} onLayout={(e) => setOuter(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <>
          {ticks.map((tick) => (
            <Text key={tick} style={[styles.yLabel, { top: yOf(tick) - 7 }]}>
              {fmtTick(tick)}
            </Text>
          ))}
          <View style={{ marginLeft: axisW, width, height }}>
            <Svg width={width} height={height} pointerEvents="none">
              <Defs>
                <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={stroke} stopOpacity={0.28} />
                  <Stop offset="1" stopColor={stroke} stopOpacity={0.02} />
                </LinearGradient>
              </Defs>
              {ticks.map((tick) => (
                <Line
                  key={tick}
                  x1={0}
                  y1={yOf(tick)}
                  x2={width}
                  y2={yOf(tick)}
                  stroke={colors.divider}
                  strokeWidth={1}
                />
              ))}
              <Path d={area} fill={`url(#${gradientId})`} />
              <Path d={line} stroke={stroke} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
              {activeCoord ? (
                <>
                  <Line
                    x1={activeCoord.x}
                    y1={0}
                    x2={activeCoord.x}
                    y2={plotH}
                    stroke={colors.textMuted}
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                  <Circle cx={activeCoord.x} cy={activeCoord.y} r={4.5} fill={stroke} stroke={colors.surfaceCard} strokeWidth={2} />
                </>
              ) : (
                <Circle cx={last.x} cy={last.y} r={4.5} fill={stroke} stroke={colors.surfaceCard} strokeWidth={2} />
              )}
            </Svg>
            {marks.map((mark) => (
              <Text
                key={`${mark.label}-${mark.x}`}
                style={[styles.xLabel, { left: Math.max(0, Math.min(width - 24, mark.x - 12)), top: plotH + 3 }]}
              >
                {mark.label}
              </Text>
            ))}
            {!activePoint ? (
              <View
                pointerEvents="none"
                style={[styles.badge, { backgroundColor: stroke, left: Math.max(0, last.x - 44), top: Math.max(0, last.y - 26) }]}
              >
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            ) : null}
          </View>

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
                {valueKey === "price"
                  ? `${money(activePoint.price)} ${unitSuffix}`
                  : `${num(activePoint.arrivals)} ${MEASURE[activePoint.unit ?? ""] ?? ""}`.trim()}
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
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
  yLabel: {
    position: "absolute",
    left: 0,
    width: 32,
    textAlign: "left",
    fontFamily: fonts.regular,
    fontSize: 10, lineHeight: 14,
    color: colors.textSecondary,
  },
  xLabel: {
    position: "absolute",
    width: 24,
    textAlign: "center",
    fontFamily: fonts.regular,
    fontSize: 10, lineHeight: 14,
    color: colors.textSecondary,
  },
  badge: { position: "absolute", borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3 },
  badgeText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.onBrand },
  tooltip: {
    position: "absolute",
    top: 0,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 5,
    paddingHorizontal: 8,
    gap: 1,
    ...shadow.card,
  },
  tipDate: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  tipValue: { fontFamily: fonts.extrabold, fontSize: 13.5, lineHeight: 18 },
  tipMeta: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textMuted },
});
