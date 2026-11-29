import React from 'react';
import { NepalFlagIcon } from './NepalFlagIcon';

interface NepalMapIconProps {
  width?: number;
  height?: number;
  color?: string;
}

/**
 * Clean vector of the National Flag of Nepal for +977 phone prefix.
 * Replaces the previous border outline that looked like a bread.
 */
export const NepalMapIcon: React.FC<NepalMapIconProps> = ({
  width = 20,
  height = 24,
}) => {
  return <NepalFlagIcon width={width} height={height} />;
};

export { NepalFlagIcon };
