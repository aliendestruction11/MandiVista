import { Feather as FeatherBase, Ionicons as IoniconsBase } from "@expo/vector-icons";
import React from "react";

import { useScale } from "@/src/theme/scale";

/** Drop-in icon sets whose size follows the page's element-size scale. */
type FeatherProps = React.ComponentProps<typeof FeatherBase>;
type IoniconsProps = React.ComponentProps<typeof IoniconsBase>;

export function Feather({ size = 24, ...rest }: FeatherProps) {
  const s = useScale();
  return <FeatherBase {...rest} size={Math.round((size * s.size) / 100)} />;
}
Feather.glyphMap = FeatherBase.glyphMap;

export function Ionicons({ size = 24, ...rest }: IoniconsProps) {
  const s = useScale();
  return <IoniconsBase {...rest} size={Math.round((size * s.size) / 100)} />;
}
Ionicons.glyphMap = IoniconsBase.glyphMap;
