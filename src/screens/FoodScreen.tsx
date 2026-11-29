import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { UtensilsCrossed, ArrowLeft, Clock, Sparkles } from 'lucide-react-native';
import { colors } from '../constants/theme';

interface FoodScreenProps {
  onBack?: () => void;
}

export const FoodScreen: React.FC<FoodScreenProps> = ({ onBack }) => {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <ArrowLeft size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        )}
        <Text style={styles.topBarTitle}>Restaurants & Food</Text>
        <View style={{ width: onBack ? 40 : 0 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.iconCircle}>
          <UtensilsCrossed size={48} color={colors.brandGreen} strokeWidth={2.2} />
        </View>

        <Text style={styles.heading}>Fresh Kitchens Coming to Gozi</Text>
        <Text style={styles.subheading}>
          We are partnering with the finest local restaurants and cloud kitchens in Hetauda to bring piping hot meals to your doorstep in minutes.
        </Text>

        <View style={styles.featureBox}>
          <View style={styles.featureItem}>
            <Clock size={18} color={colors.brandGreen} />
            <Text style={styles.featureText}>Lightning 15-20 Min Kitchen Dispatches</Text>
          </View>
          <View style={styles.featureItem}>
            <Sparkles size={18} color={colors.brandOrange} />
            <Text style={styles.featureText}>Curated Momo, Biryani, Pizza & Beverages</Text>
          </View>
        </View>

        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>RESTAURANT ONBOARDING IN PROGRESS</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    flex: 1,
    textAlign: 'center',
  },
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    paddingBottom: 100,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  heading: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 10,
  },
  subheading: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
    marginBottom: 24,
  },
  featureBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    width: '100%',
    maxWidth: 320,
    gap: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    flex: 1,
  },
  statusBadge: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#15803D',
    letterSpacing: 0.5,
  },
});
