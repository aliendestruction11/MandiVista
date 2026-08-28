import React, { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { colors } from "@/src/theme/tokens";

/**
 * The approved auth-screen backdrop: off-white surface, a very faint dotted
 * world-map watermark in the upper area and layered pale-green waves at the
 * bottom. Rendered with react-native-svg (not raster) so it stays crisp on every
 * density and stays cheap on low-end Android.
 */

// Coarse landmass mask — North America, South America, Europe/Africa, Asia, Oceania.
const MAP: string[] = [
  "...........................................",
  "......####......#####...........####.......",
  "....########..#########.......########.....",
  "...##########.###########....##########....",
  "...##########..##########...############...",
  "....########....########....############...",
  ".....#####.......######......###########...",
  "......###.........#####.......#########....",
  ".......#..........#####.........######.....",
  "..................#####..........####......",
  "..................#####...........##.......",
  "..................####.....................",
  "...........####...####....####.............",
  "..........######..####...######............",
  "..........######..###....######....##......",
  "..........#####...##.....#####....####.....",
  "...........####..........####......###.....",
  "............##............##...............",
];

const COLS = 43;
const ROWS = MAP.length;

export function BrandBackground({
  children,
  showMap = true,
}: {
  children?: React.ReactNode;
  showMap?: boolean;
}) {
  const { width, height } = useWindowDimensions();

  const dots = useMemo(() => {
    const cellW = width / COLS;
    const mapHeight = Math.min(height * 0.42, width * 0.62);
    const cellH = mapHeight / ROWS;
    const r = Math.max(1.1, Math.min(cellW, cellH) * 0.2);
    const out: { x: number; y: number }[] = [];
    for (let row = 0; row < ROWS; row += 1) {
      const line = MAP[row];
      for (let col = 0; col < COLS; col += 1) {
        if (line[col] === "#") {
          out.push({ x: col * cellW + cellW / 2, y: row * cellH + cellH / 2 });
        }
      }
    }
    return { out, r, mapHeight };
  }, [width, height]);

  const waveHeight = Math.max(150, height * 0.24);

  return (
    <View style={styles.root}>
      {showMap ? (
        <View
          pointerEvents="none"
          style={[styles.mapLayer, { height: dots.mapHeight, top: height * 0.03 }]}
        >
          <Svg width={width} height={dots.mapHeight}>
            {dots.out.map((dot, index) => (
              <Circle
                key={`d${index}`}
                cx={dot.x}
                cy={dot.y}
                r={dots.r}
                fill={colors.textMuted}
                opacity={0.16}
              />
            ))}
          </Svg>
        </View>
      ) : null}

      <View pointerEvents="none" style={[styles.waveLayer, { height: waveHeight }]}>
        <Svg width={width} height={waveHeight} viewBox={`0 0 ${width} ${waveHeight}`}>
          <Path
            d={`M0 ${waveHeight * 0.42} C ${width * 0.28} ${waveHeight * 0.18} ${width * 0.6} ${
              waveHeight * 0.72
            } ${width} ${waveHeight * 0.34} L ${width} ${waveHeight} L 0 ${waveHeight} Z`}
            fill={colors.brandLight}
            opacity={0.07}
          />
          <Path
            d={`M0 ${waveHeight * 0.64} C ${width * 0.32} ${waveHeight * 0.4} ${width * 0.66} ${
              waveHeight * 0.94
            } ${width} ${waveHeight * 0.56} L ${width} ${waveHeight} L 0 ${waveHeight} Z`}
            fill={colors.brand}
            opacity={0.06}
          />
          <Path
            d={`M0 ${waveHeight * 0.84} C ${width * 0.36} ${waveHeight * 0.66} ${width * 0.7} ${
              waveHeight * 1.04
            } ${width} ${waveHeight * 0.78} L ${width} ${waveHeight} L 0 ${waveHeight} Z`}
            fill={colors.brand}
            opacity={0.08}
          />
        </Svg>
      </View>

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  mapLayer: { position: "absolute", left: 0, right: 0 },
  waveLayer: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
