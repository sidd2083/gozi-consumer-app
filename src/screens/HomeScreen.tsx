import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  RefreshControl,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import {
  ChevronDown,
  User,
  Zap,
  Package,
  Sparkles,
  ShoppingBag,
  BookOpen,
  Trophy,
  MapPin,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { FadeHeaderGradient } from '../components/FadeHeaderGradient';
import { AnimatedSearchBar } from '../components/AnimatedSearchBar';
import { AnimatedBrandTitle } from '../components/AnimatedBrandTitle';
import { ActiveOrderCard } from '../components/ActiveOrderCard';
import { CategoryCard } from '../components/CategoryCard';
import { ProductCard3Col } from '../components/ProductCard3Col';
import { SmartLoader } from '../components/SmartLoader';
import { BlinkitHomeSkeleton } from '../components/ShimmerSkeleton';
import { subscribeCategories, subscribeProducts, subscribeSections } from '../services/dataService';
import { calculateDeliveryEta, formatCleanDoorstepAddress } from '../utils/geo';
import { Category, Product, DepartmentName, StoreSection } from '../types';

interface HomeScreenProps {
  onNavigateToCategory: (categoryId: string) => void;
  onNavigateToSearch: () => void;
  onNavigateToProfile: () => void;
  onOpenAddressSelector: () => void;
  onNavigateToTracking: (orderId: string) => void;
  onNavigateToSection: (sectionKey: string) => void;
  onSelectProduct: (product: Product) => void;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

const SCREEN_PADDING = 12;

// Horizontal Quick Filter Chips with Icons (100% Quick Commerce)
const QUICK_FILTERS: { id: string; label: string; icon: React.FC<any> }[] = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'grocery', label: 'Grocery', icon: ShoppingBag },
  { id: 'stationery', label: 'Stationery', icon: BookOpen },
  { id: 'tech', label: 'Tech', icon: Zap },
  { id: 'sports', label: 'Sports', icon: Trophy },
  { id: 'essentials', label: 'Essentials', icon: Package },
];

const MAIN_SECTIONS: { dept: DepartmentName; label: string }[] = [
  { dept: 'Grocery & Kitchen', label: 'Grocery & Kitchen' },
  { dept: 'Snacks & Drinks', label: 'Snacks & Drinks' },
  { dept: 'Liquors & Smokes', label: 'Liquors & Smokes' },
  { dept: 'Beauty & Personal Care', label: 'Beauty & Personal Care' },
  { dept: 'Household Essentials & Stationery', label: 'Household Essentials & Stationery' },
];

const SHELF_SECTIONS: { dept: DepartmentName; label: string }[] = [
  { dept: 'Late Night Combos', label: 'Late Night Combos' },
  { dept: 'Frozen Items', label: 'Frozen Items' },
  { dept: 'Trending Products', label: 'Trending Products' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateToCategory,
  onNavigateToSearch,
  onNavigateToProfile,
  onOpenAddressSelector,
  onNavigateToTracking,
  onNavigateToSection,
  onSelectProduct,
  onScroll,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const {
    activeAddress,
    appConfig,
    activeOrders,
    ordersLoading,
    ordersError,
    ordersFromCache,
  } = useApp();
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Responsive widths:
  // 4 columns for categories on mobile (5-6 on larger tablets):
  const catCols = windowWidth >= 768 ? 6 : windowWidth >= 560 ? 5 : 4;
  const catGap = 8;
  const catCardWidth = Math.floor((windowWidth - 24 - catGap * (catCols - 1)) / catCols);
  // 3 columns for products: (width - 24 padding - 16 gaps) / 3
  const prodCardWidth = Math.floor((windowWidth - 24 - 16) / 3);

  useEffect(() => {
    const unsubSecs = subscribeSections((secs) => {
      setSections(secs);
    });
    const unsubCats = subscribeCategories((cats) => {
      setCategories(cats);
      setInitialLoading(false);
    });
    const unsubProds = subscribeProducts(null, (prods) => {
      setProducts(prods);
      setInitialLoading(false);
    });
    return () => {
      unsubSecs();
      unsubCats();
      unsubProds();
    };
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 400);
  };

  // Dynamic ETA from Dark Store to user address
  const eta = useMemo(
    () => calculateDeliveryEta(activeAddress?.lat, activeAddress?.lng),
    [activeAddress?.lat, activeAddress?.lng]
  );

  const groupedCategories = useMemo(() => {
    const CANONICAL_FALLBACK_ORDER: Record<string, number> = {
      'grocery & kitchen': 1,
      'snacks & drinks': 2,
      'beauty & personal care': 3,
      'household essentials & stationery': 4,
      'household essentials': 4,
      'liquors & smokes': 5,
    };

    const sectionOrderById = new Map<string, number>();
    const sectionOrderByName = new Map<string, number>();
    const sectionNameById = new Map<string, string>();
    sections.forEach((s, idx) => {
      const orderVal = s.displayOrder ?? idx + 1;
      sectionOrderById.set(s.id, orderVal);
      sectionOrderByName.set(s.name.toLowerCase().trim(), orderVal);
      sectionNameById.set(s.id, s.name);
    });

    const groups: { [key: string]: { order: number; cats: Category[] } } = {};
    categories.forEach((cat) => {
      const resolvedLabel =
        (cat.sectionId && sectionNameById.get(cat.sectionId)) ||
        cat.sectionName ||
        cat.department ||
        'All Categories';

      const lower = resolvedLabel.toLowerCase().trim();
      const order =
        (cat.sectionId ? sectionOrderById.get(cat.sectionId) : undefined) ??
        sectionOrderByName.get(lower) ??
        CANONICAL_FALLBACK_ORDER[lower] ??
        999;

      if (!groups[resolvedLabel]) {
        groups[resolvedLabel] = { order, cats: [] };
      }
      groups[resolvedLabel].cats.push(cat);
    });

    return Object.entries(groups)
      .sort((a, b) => a[1].order - b[1].order)
      .map(([label, data]) => ({
        label,
        cats: data.cats.sort((x, y) => (x.displayOrder || 0) - (y.displayOrder || 0)),
      }));
  }, [categories, sections]);

  const availableProducts = useMemo(
    () => products.filter((p) => !p.isHidden),
    [products]
  );

  const trendingProducts = useMemo(
    () => {
      const trending = products.filter((p) => p.isTrending && !p.isHidden);
      return trending.length > 0 ? trending.slice(0, 12) : availableProducts.slice(0, 12);
    },
    [products, availableProducts]
  );

  const handleFilterPress = (filterId: string) => {
    setActiveFilter(filterId);
    if (filterId !== 'all') {
      onNavigateToSection(filterId);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <FadeHeaderGradient height={240} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brandGreen}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        {/* Top Header */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
          {/* Row 1: Brand Typography + 13 minutes ETA + Profile Avatar */}
          <View style={styles.topBrandRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <AnimatedBrandTitle />

              <View style={styles.deliveryTimeRow}>
                <Text style={styles.bigDeliveryMinutes}>{eta.label}</Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.avatarButton}
              onPress={onNavigateToProfile}
            >
              <User size={19} color={colors.textPrimary} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {/* Location Dropdown (Exact readable doorstep address) */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.addressBar}
            onPress={onOpenAddressSelector}
          >
            <View style={styles.addressMeta}>
              <View style={styles.addressNameRow}>
                <MapPin size={14} color="#F26A1B" strokeWidth={2.5} />
                <Text style={styles.deliveryToLabel}>DELIVERY TO</Text>
              </View>
              <View style={styles.addressNameRow}>
                <Text numberOfLines={1} style={styles.addressText}>
                  {formatCleanDoorstepAddress(activeAddress?.fullAddress)}
                </Text>
                <ChevronDown size={15} color={colors.textPrimary} strokeWidth={2.5} />
              </View>
            </View>
          </TouchableOpacity>

          {/* Search Bar */}
          <AnimatedSearchBar onPress={onNavigateToSearch} />

          {/* Horizontal Quick Filter Chips WITH ICONS */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipScroll}
          >
            {QUICK_FILTERS.map((chip) => {
              const isSelected = activeFilter === chip.id;
              const IconComp = chip.icon;

              return (
                <TouchableOpacity
                  key={chip.id}
                  activeOpacity={0.75}
                  onPress={() => handleFilterPress(chip.id)}
                  style={[
                    styles.filterChip,
                    isSelected && styles.filterChipActive,
                  ]}
                >
                  <IconComp
                    size={14}
                    color={isSelected ? '#FFFFFF' : '#475569'}
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextActive,
                    ]}
                  >
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Live Active Order Banner (Always visible immediately below header until finalized) */}
        <ActiveOrderCard
          activeOrders={activeOrders}
          loading={ordersLoading}
          error={ordersError}
          fromCache={ordersFromCache}
          fallbackEtaMinutes={appConfig.estimatedMinutes || eta.minutes}
          onTrackOrder={(orderId) => onNavigateToTracking(orderId)}
        />

        {/* Blinkit / Zepto Shimmer Skeleton while initial catalog loads */}
        {initialLoading && groupedCategories.length === 0 && availableProducts.length === 0 && (
          <BlinkitHomeSkeleton />
        )}

        {/* 1st Position: Primary Category Group (Prominent 3-per-row Categories) */}
        {groupedCategories.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>{groupedCategories[0].label}</Text>
            <View style={styles.catGrid}>
              {groupedCategories[0].cats.map((cat) => (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  width={catCardWidth}
                  onPress={() => onNavigateToCategory(cat.id)}
                />
              ))}
            </View>
          </View>
        )}

        {/* Subsequent Category Groups */}
        {groupedCategories.slice(1).map((group) => (
          <View key={group.label} style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>{group.label}</Text>
            <View style={styles.catGrid}>
              {group.cats.map((cat) => (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  width={catCardWidth}
                  onPress={() => onNavigateToCategory(cat.id)}
                />
              ))}
            </View>
          </View>
        ))}

        {/* Real Products Feed from Admin: 3-IN-A-ROW PRODUCTS */}
        {availableProducts.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>Daily Essentials & Fresh Picks</Text>
            <View style={styles.productGrid3Col}>
              {availableProducts.map((prod) => (
                <ProductCard3Col
                  key={prod.id}
                  product={prod}
                  onPress={() => onSelectProduct(prod)}
                  width={prodCardWidth}
                />
              ))}
            </View>
          </View>
        )}

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Smart Loader */}
      <SmartLoader loading={initialLoading} delayMs={600} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 20,
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 50,
    paddingBottom: 4,
    zIndex: 1,
  },
  topBrandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  brandTitleGo: {
    fontSize: 28,
    fontWeight: '900',
    color: '#F26A1B', // Logo Orange
    letterSpacing: -0.4,
  },
  brandTitleZi: {
    fontSize: 28,
    fontWeight: '900',
    color: '#27A98C', // Logo Teal-Green
    letterSpacing: -0.4,
  },
  brandTitleIn: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  deliveryTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  bigDeliveryMinutes: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.6,
  },

  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  addressBar: {
    marginBottom: 10,
    marginTop: 2,
  },
  addressMeta: {
    width: '100%',
  },
  deliveryToLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  addressNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
    gap: 4,
  },
  addressText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    maxWidth: '92%',
  },
  filterChipScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: colors.brandGreen,
    borderColor: colors.brandGreen,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  foodSectionBlock: {
    paddingHorizontal: SCREEN_PADDING,
    marginTop: 14,
  },
  foodSpotlightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    borderRadius: 20,
    padding: 14,
    shadowColor: colors.brandGreen,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  foodIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  foodCardText: {
    flex: 1,
  },
  foodHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  foodCardTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  foodNewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  foodNewText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#C2410C',
  },
  foodCardSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#047857',
    marginTop: 2,
  },
  sectionBlock: {
    paddingHorizontal: SCREEN_PADDING,
    marginTop: 18,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 12,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  productGrid3Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
