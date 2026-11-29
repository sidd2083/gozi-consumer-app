import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

interface NepalFlagIconProps {
  width?: number;
  height?: number;
}

/**
 * Authentic, sharp vector of the National Flag of Nepal (Crimson & Blue Double Pennant).
 * Used for the +977 phone country code prefix.
 */
export const NepalFlagIcon: React.FC<NepalFlagIconProps> = ({
  width = 22,
  height = 26,
}) => {
  return (
    <Svg width={width} height={height} viewBox="0 0 34 40" fill="none">
      {/* Outer Deep Blue Border */}
      <Path
        d="M 3 2 L 31 18 L 13 18 L 33 38 L 3 38 Z"
        fill="#003893"
        stroke="#003893"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Inner Crimson Red Double Pennant */}
      <Path
        d="M 5.5 5 L 26.5 16.5 L 11.5 16.5 L 28 35.5 L 5.5 35.5 Z"
        fill="#DC143C"
        strokeLinejoin="round"
      />

      {/* Upper Pennant: White Crescent Moon with Sun Emblem */}
      <Path
        d="M 9.5 9.5 C 9.5 13 14.5 13.5 15 11 C 13.8 12.5 10.8 11.8 11 9 C 10.2 9.2 9.5 9.3 9.5 9.5 Z"
        fill="#FFFFFF"
      />
      <Circle cx="12.5" cy="11.5" r="1.3" fill="#FFFFFF" />

      {/* Lower Pennant: White 12-pointed Sun Symbol */}
      <Circle cx="13" cy="27" r="3.2" fill="#FFFFFF" />
      <Path
        d="M 13 22.5 L 13 31.5 M 8.5 27 L 17.5 27 M 9.8 23.8 L 16.2 30.2 M 9.8 30.2 L 16.2 23.8"
        stroke="#DC143C"
        strokeWidth="0.8"
      />
    </Svg>
  );
};
