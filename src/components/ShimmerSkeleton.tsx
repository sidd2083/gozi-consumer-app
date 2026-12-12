import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, ViewStyle } from 'react-native';

interface ShimmerBoxProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
}

/**
 * Lightweight 60fps shimmer skeleton block using native-driver opacity/translate sweep.
 * Safe for low-end Android devices.
 */
export const ShimmerBox: React.FC<ShimmerBoxProps> = ({
  width = '100%',
  height,
  borderRadius = 10,
  style,
}) => {
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const opacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0.95],
  });

  const sheenTranslate = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-40, 140],
  });

  return (
    <View
      style={[
        styles.boxBase,
        { width, height, borderRadius },
        style,
      ]}
    >
      <Animated.View style={[styles.boxFill, { opacity }]} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sheen,
          {
            transform: [{ translateX: sheenTranslate }],
          },
        ]}
      />
    </View>
  );
};

export const BlinkitHomeSkeleton: React.FC = () => {
  return (
    <View style={styles.homeWrap}>
      {/* Delivery ETA / Hero Banner Skeleton */}
      <View style={styles.heroCard}>
        <View style={styles.rowBetween}>
          <View style={{ gap: 8, flex: 1 }}>
            <ShimmerBox width="45%" height={14} borderRadius={6} />
            <ShimmerBox width="78%" height={22} borderRadius={8} />
            <ShimmerBox width="60%" height={12} borderRadius={6} />
          </View>
          <ShimmerBox width={64} height={64} borderRadius={16} />
        </View>
      </View>

      {/* Section Title */}
      <View style={styles.sectionHeader}>
        <ShimmerBox width={150} height={16} borderRadius={6} />
        <ShimmerBox width={54} height={14} borderRadius={6} />
      </View>

      {/* 2 rows x 4 cols Category Skeletons */}
      {[0, 1].map((row) => (
        <View key={row} style={styles.catRow}>
          {[0, 1, 2, 3].map((col) => (
            <View key={col} style={styles.catItem}>
              <ShimmerBox width="100%" height={74} borderRadius={14} />
              <ShimmerBox width="75%" height={10} borderRadius={5} style={{ marginTop: 6 }} />
            </View>
          ))}
        </View>
      ))}

      {/* Bestsellers Section */}
      <View style={styles.sectionHeader}>
        <ShimmerBox width={170} height={16} borderRadius={6} />
        <ShimmerBox width={54} height={14} borderRadius={6} />
      </View>

      {/* 3-col Product Card Skeletons */}
      <View style={styles.prodRow}>
        {[0, 1, 2].map((col) => (
          <View key={col} style={styles.prodCard}>
            <ShimmerBox width="100%" height={92} borderRadius={12} />
            <ShimmerBox width="85%" height={11} borderRadius={5} style={{ marginTop: 8 }} />
            <ShimmerBox width="50%" height={10} borderRadius={5} style={{ marginTop: 5 }} />
            <View style={styles.prodFooter}>
              <ShimmerBox width={42} height={14} borderRadius={5} />
              <ShimmerBox width={48} height={24} borderRadius={8} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

export const BlinkitCategoryGridSkeleton: React.FC = () => {
  return (
    <View style={styles.catGridWrap}>
      {[0, 1, 2].map((row) => (
        <View key={row} style={styles.catGridRow}>
          {[0, 1].map((col) => (
            <View key={col} style={styles.catGridCard}>
              <ShimmerBox width="100%" height={112} borderRadius={12} />
              <ShimmerBox width="86%" height={12} borderRadius={5} style={{ marginTop: 10 }} />
              <ShimmerBox width="45%" height={10} borderRadius={5} style={{ marginTop: 6 }} />
              <View style={styles.prodFooter}>
                <ShimmerBox width={48} height={15} borderRadius={6} />
                <ShimmerBox width={58} height={28} borderRadius={8} />
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  boxBase: {
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
    position: 'relative',
  },
  boxFill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#F3F4F6',
  },
  sheen: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 60,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  homeWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 14,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  catRow: {
    flexDirection: 'row',
    gap: 10,
  },
  catItem: {
    flex: 1,
    alignItems: 'center',
  },
  prodRow: {
    flexDirection: 'row',
    gap: 10,
  },
  prodCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  prodFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  catGridWrap: {
    padding: 10,
    gap: 10,
  },
  catGridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  catGridCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
});
