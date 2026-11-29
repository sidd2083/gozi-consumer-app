import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Image } from 'react-native';
import { Sparkles } from 'lucide-react-native';

interface AnimatedBrandTitleProps {
  size?: 'normal' | 'large';
}

export const AnimatedBrandTitle: React.FC<AnimatedBrandTitleProps> = ({
  size = 'normal',
}) => {
  const transitionAnim = useRef(new Animated.Value(0)).current;
  const sparkAnim = useRef(new Animated.Value(0)).current;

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

    // Continuous sparkling, floating pulse animation
    const sparkLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkAnim, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(sparkAnim, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: true,
        }),
      ])
    );

    colorLoop.start();
    sparkLoop.start();

    return () => {
      colorLoop.stop();
      sparkLoop.stop();
    };
  }, [transitionAnim, sparkAnim]);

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

  // Spark scale & rotation
  const sparkScale = sparkAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.85, 1.25, 0.85],
  });

  const sparkRotate = sparkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-10deg', '20deg'],
  });

  const sparkOpacity = sparkAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.6, 1.0, 0.6],
  });

  const isLarge = size === 'large';

  return (
    <View style={styles.container}>
      {/* Circular Gozii Mini Badge */}
      <View style={styles.logoBadge}>
        <Image
          source={require('../../assets/images/gozi-logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>

      {/* 2-Color Smoothly Transitioning Brand Title */}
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

      {/* Floating Animated Spark */}
      <Animated.View
        style={[
          styles.sparkContainer,
          {
            transform: [{ scale: sparkScale }, { rotate: sparkRotate }],
            opacity: sparkOpacity,
          },
        ]}
      >
        <Sparkles size={16} color="#F26A1B" strokeWidth={2.5} />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logoBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
    overflow: 'hidden',
  },
  logoImage: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  brandLetter: {
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  brandNormal: {
    fontSize: 26,
  },
  brandLarge: {
    fontSize: 32,
  },
  brandIn: {
    fontWeight: '700',
    color: '#1E293B',
  },
  brandInNormal: {
    fontSize: 18,
  },
  brandInLarge: {
    fontSize: 22,
  },
  sparkContainer: {
    marginLeft: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
