import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, ViewStyle } from 'react-native';

interface PageTransitionViewProps {
  children: React.ReactNode;
  direction?: 'forward' | 'back' | 'fade';
  style?: ViewStyle;
}

/**
 * Snappy Blinkit/Zepto-style screen transition using native-driver transforms.
 */
export const PageTransitionView: React.FC<PageTransitionViewProps> = ({
  children,
  direction = 'forward',
  style,
}) => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: direction === 'fade' ? 160 : 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [direction, progress]);

  const startX = direction === 'forward' ? 28 : direction === 'back' ? -22 : 0;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [startX, 0],
  });

  const opacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 1],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        style,
        {
          opacity,
          transform: [{ translateX }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});
