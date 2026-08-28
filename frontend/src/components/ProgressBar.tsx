import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { colors, radius } from "@/src/theme/tokens";

export function ProgressBar({
  progress,
  testID,
  height = 6,
}: {
  progress: number;
  testID: string;
  height?: number;
}) {
  const value = useSharedValue(0);

  useEffect(() => {
    value.value = withTiming(Math.max(0, Math.min(1, progress)), {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, value]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${value.value * 100}%`,
  }));

  return (
    <View testID={testID} style={[styles.track, { height, borderRadius: height }]}>
      <Animated.View style={[styles.fill, { borderRadius: height }, barStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: "100%",
    backgroundColor: colors.border,
    overflow: "hidden",
    borderRadius: radius.pill,
  },
  fill: { height: "100%", backgroundColor: colors.brand },
});
