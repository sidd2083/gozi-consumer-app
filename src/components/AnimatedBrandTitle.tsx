import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';

interface AnimatedBrandTitleProps {
  size?: 'normal' | 'large';
}

/**
 * Pure 2-color smoothly transitioning Brand Title: GOZI in.
 * No logo emblem, no star/spark - ultra clean, modern Blinkit-style typography.
 */
export const AnimatedBrandTitle: React.FC<AnimatedBrandTitleProps> = ({
  size = 'normal',
}) => {
  const transitionAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Smooth 2-color loop switching between Brand Orange (#F26A1B) and Teal (#25A689)
    const colorLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(transitionAnim, {
          toValue: 1,
          duration: 2800,
          useNativeDriver: false,
        }),
        Animated.timing(transitionAnim, {
          toValue: 0,
          duration: 2800,
          useNativeDriver: false,
        }),
      ])
    );

    colorLoop.start();

    return () => {
      colorLoop.stop();
    };
  }, [transitionAnim]);

  // Color transitions: "GO" shifts Orange -> Teal -> Orange
  const goColor = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#F26A1B', '#25A689'],
  });

  // "ZI" shifts Teal -> Orange -> Teal (mirror transition)
  const ziColor = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#25A689', '#F26A1B'],
  });

  const isLarge = size === 'large';

  return (
    <View style={styles.container}>
      <View style={styles.textRow}>
        <Animated.Text
          style={[
            styles.brandLetter,
            isLarge ? styles.brandLarge : styles.brandNormal,
            { color: goColor },
          ]}
        >
          GO
        </Animated.Text>
        <Animated.Text
          style={[
            styles.brandLetter,
            isLarge ? styles.brandLarge : styles.brandNormal,
            { color: ziColor },
          ]}
        >
          ZI
        </Animated.Text>
        <Animated.Text
          style={[
            styles.brandIn,
            isLarge ? styles.brandInLarge : styles.brandInNormal,
          ]}
        >
          {' '}in
        </Animated.Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  brandLetter: {
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  brandNormal: {
    fontSize: 27,
  },
  brandLarge: {
    fontSize: 34,
  },
  brandIn: {
    fontWeight: '700',
    color: '#0F172A',
  },
  brandInNormal: {
    fontSize: 19,
  },
  brandInLarge: {
    fontSize: 24,
  },
});
