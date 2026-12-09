import React from "react";
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from "react-native-svg";

import { colors } from "@/src/theme/tokens";

const SKIN = ["#F2C9A5", "#E0A878", "#C68A5E", "#A86F48", "#8A5535"];
const SHIRT = ["#1F7A3E", "#E3A72F", "#3B6FD4", "#8B5BB8", "#D9534F", "#2A9D8F"];
const BG = [colors.brandTint, colors.goldTint, "#E6EEF8", "#F0E8F6", "#FBE9E7", "#E3F4F1"];
const HAIR = ["#2B2118", "#3A2A1D", "#1A1A1A", "#5A4636"];

function hash(seed: string): number {
  let h = 7;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * A friendly flat doodle of a person. Phonebook contacts have no photo, so the same seed
 * always draws the same character: variation in skin, hair or turban, beard and shirt.
 */
export function DoodleAvatar({ seed, size = 30 }: { seed: string; size?: number }) {
  const h = hash(seed || "?");
  const skin = SKIN[h % SKIN.length];
  const shirt = SHIRT[(h >> 3) % SHIRT.length];
  const bg = BG[(h >> 5) % BG.length];
  const hair = HAIR[(h >> 7) % HAIR.length];
  const style = (h >> 9) % 6; // 0 short, 1 side-part, 2 long, 3 pagdi, 4 cap, 5 bald + beard
  const beard = style === 5 || (h >> 12) % 4 === 0;
  const female = style === 2;

  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs>
        <ClipPath id="c">
          <Circle cx="20" cy="20" r="20" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#c)">
        <Rect width="40" height="40" fill={bg} />
        {/* long hair sits behind the head */}
        {female ? <Path d="M9 21 C8 9 32 9 31 21 L32 34 L8 34 Z" fill={hair} /> : null}
        {/* shoulders */}
        <Path d="M3 42 C4 31 11 29 20 29 C29 29 36 31 37 42 Z" fill={shirt} />
        <Rect x="17" y="24" width="6" height="7" rx="2" fill={skin} />
        {beard ? <Path d="M12 20 C12 31 28 31 28 20 L28 24 C28 32 12 32 12 24 Z" fill={hair} /> : null}
        {/* head */}
        <Circle cx="20" cy="18" r="8.5" fill={skin} />
        {/* hair / headgear */}
        {style === 0 ? <Path d="M11.5 17 C11 8 29 8 28.5 17 C25 13 15 13 11.5 17 Z" fill={hair} /> : null}
        {style === 1 ? <Path d="M11.5 18 C10 7 30 7 28.5 18 C27 14 22 12 17 12 C14 12 12.5 14 11.5 18 Z" fill={hair} /> : null}
        {style === 2 ? <Path d="M11.5 18 C11 8 29 8 28.5 18 C26 13 20 12 14 14 C12.5 15 12 16 11.5 18 Z" fill={hair} /> : null}
        {style === 3 ? (
          <>
            <Path d="M10.5 16 C9 5 31 5 29.5 16 C27 12 13 12 10.5 16 Z" fill="#E3A72F" />
            <Path d="M11 14 C16 10.5 24 10.5 29 14" stroke="#B9791B" strokeWidth="1" fill="none" />
          </>
        ) : null}
        {style === 4 ? (
          <>
            <Path d="M11 15.5 C11 8 29 8 29 15.5 Z" fill="#F4F1E8" />
            <Rect x="10" y="14.5" width="20" height="2" rx="1" fill="#E5DFD0" />
          </>
        ) : null}
        {/* face */}
        <Circle cx="16.6" cy="18.5" r="0.95" fill="#2B2118" />
        <Circle cx="23.4" cy="18.5" r="0.95" fill="#2B2118" />
        <Path d="M17.2 22 Q20 24.2 22.8 22" stroke={beard ? "#F4F1E8" : "#7A3E2B"} strokeWidth="1.1" fill="none" strokeLinecap="round" />
      </G>
    </Svg>
  );
}
