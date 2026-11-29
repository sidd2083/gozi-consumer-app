import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

interface NepalFlagIconProps {
  width?: number;
  height?: number;
}

/**
 * Official, authentic National Flag of Nepal.
 * Clean transparent PNG with exact proportions, crimson double pennant, and celestial emblems.
 */
export const NepalFlagIcon: React.FC<NepalFlagIconProps> = ({
  width = 20,
  height = 24,
}) => {
  return (
    <View style={[styles.container, { width, height }]}>
      <Image
        source={require('../../assets/images/nepal-flag.png')}
        style={{ width, height }}
        resizeMode="contain"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
