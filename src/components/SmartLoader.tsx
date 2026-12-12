import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Zap } from 'lucide-react-native';
import { colors } from '../constants/theme';

interface SmartLoaderProps {
  loading: boolean;
  delayMs?: number;
  message?: string;
}

/**
 * Blinkit / Zepto inspired quick-commerce loader:
 * - Avoids flashing for fast <250ms loads.
 * - Shows a crisp floating card with pulsing delivery bolt,
 *   expanding ripple ring, and smooth progress sweep bar.
 */
export const SmartLoader: React.FC<SmartLoaderProps> = ({
  loading,
  delayMs = 250,
  message = 'Everything at your doorstep in 13 mins',
}) => {
  const [shouldShow, setShouldShow] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const ringAnim = useRef(new Animated.Value(0)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let loopPulse: Animated.CompositeAnimation | null = null;
    let loopRing: Animated.CompositeAnimation | null = null;
    let loopBar: Animated.CompositeAnimation | null = null;

    if (loading) {
      timer = setTimeout(() => {
        setShouldShow(true);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }).start();

        loopPulse = Animated.loop(
          Animated.sequence([
            Animated.timing(pulseAnim, {
              toValue: 1.1,
              duration: 550,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(pulseAnim, {
              toValue: 1,
              duration: 550,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ])
        );
        loopPulse.start();

        loopRing = Animated.loop(
          Animated.timing(ringAnim, {
            toValue: 1,
            duration: 1200,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          })
        );
        loopRing.start();

        loopBar = Animated.loop(
          Animated.timing(barAnim, {
            toValue: 1,
            duration: 950,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          })
        );
        loopBar.start();
      }, delayMs);
    } else {
      setShouldShow(false);
      fadeAnim.setValue(0);
      pulseAnim.setValue(1);
      ringAnim.setValue(0);
      barAnim.setValue(0);
    }

    return () => {
      if (timer) clearTimeout(timer);
      loopPulse?.stop();
      loopRing?.stop();
      loopBar?.stop();
    };
  }, [loading, delayMs, fadeAnim, pulseAnim, ringAnim, barAnim]);

  if (!shouldShow) return null;

  const ringScale = ringAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1.55],
  });
  const ringOpacity = ringAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.5, 0.15, 0],
  });
  const barTranslate = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-70, 140],
  });

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <View style={styles.card}>
        <View style={styles.badgeStage}>
          <Animated.View
            style={[
              styles.rippleRing,
              {
                opacity: ringOpacity,
                transform: [{ scale: ringScale }],
              },
            ]}
          />
          <Animated.View style={[styles.iconCircle, { transform: [{ scale: pulseAnim }] }]}>
            <Zap size={24} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.2} />
          </Animated.View>
        </View>

        <Text style={styles.brandTag}>GOZII EXPRESS</Text>
        <Text style={styles.messageText}>{message}</Text>

        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressThumb,
              { transform: [{ translateX: barTranslate }] },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(248, 250, 252, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  card: {
    width: 240,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 6,
  },
  badgeStage: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  rippleRing: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFE500',
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.brandGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTag: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: colors.brandGreen,
    marginBottom: 4,
  },
  messageText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 18,
  },
  progressTrack: {
    marginTop: 14,
    width: 140,
    height: 4,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressThumb: {
    width: 68,
    height: 4,
    borderRadius: 99,
    backgroundColor: colors.brandGreen,
  },
});
