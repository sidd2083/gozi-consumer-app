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
  UtensilsCrossed,
  ChevronRight,
  Sparkles,
  ShoppingBag,
  BookOpen,
  Trophy,
} from 'lucide-react-native';
import { colors } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { FadeHeaderGradient } from '../components/FadeHeaderGradient';
import { AnimatedSearchBar } from '../components/AnimatedSearchBar';
import { CategoryCard } from '../components/CategoryCard';
import { ProductCard3Col } from '../components/ProductCard3Col';
import { SmartLoader } from '../components/SmartLoader';
import { subscribeCategories, subscribeProducts } from '../services/dataService';
import { calculateDeliveryEta } from '../utils/geo';
import { Category, Product, DepartmentName } from '../types';

interface HomeScreenProps {
  onNavigateToCategory: (categoryId: string) => void;
  onNavigateToSearch: () => void;
  onNavigateToProfile: () => void;
  onOpenAddressSelector: () => void;
  onNavigateToFood: () => void;
  onNavigateToSection: (sectionKey: string) => void;
  onSelectProduct: (product: Product) => void;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

const SCREEN_PADDING = 12;

// Horizontal Quick Filter Chips with Icons
const QUICK_FILTERS: { id: string; label: string; icon: React.FC<any> }[] = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'grocery', label: 'Grocery', icon: ShoppingBag },
  { id: 'food', label: 'Food', icon: UtensilsCrossed },
  { id: 'stationery', label: 'Stationery', icon: BookOpen },
  { id: 'tech', label: 'Tech', icon: Zap },
  { id: 'sports', label: 'Sports', icon: Trophy },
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
  onNavigateToFood,
  onNavigateToSection,
  onSelectProduct,
  onScroll,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const { activeAddress } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Dynamic responsive widths:
  // 4 columns for categories: (width - 24 padding - 24 gaps) / 4
  const catCardWidth = Math.floor((windowWidth - 24 - 24) / 4);
  // 3 columns for products: (width - 24 padding - 16 gaps) / 3
  const prodCardWidth = Math.floor((windowWidth - 24 - 16) / 3);

  useEffect(() => {
    const unsubCats = subscribeCategories((cats) => {
      setCategories(cats);
      setInitialLoading(false);
    });
    const unsubProds = subscribeProducts(null, (prods) => {
      setProducts(prods);
      setInitialLoading(false);
    });
    return () => {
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

  const getDeptCategories = (dept: DepartmentName) =>
    categories.filter((c) => c.department === dept);

  const getDeptProducts = (dept: DepartmentName) =>
    products.filter((p) => p.department === dept);

  const trendingProducts = useMemo(
    () => products.filter((p) => p.isTrending).slice(0, 12),
    [products]
  );

  const handleFilterPress = (filterId: string) => {
    setActiveFilter(filterId);
    if (filterId === 'food') {
      onNavigateToFood();
    } else if (filterId !== 'all') {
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
        <View style={styles.header}>
          {/* Row 1: Brand Typography (Blinkit 2-Color: Orange GO + Teal ZI + ' in') + Profile Avatar */}
          <View style={styles.topBrandRow}>
            <View>
              <View style={styles.brandTitleRow}>
                <Text style={styles.brandTitleGo}>GO</Text>
                <Text style={styles.brandTitleZi}>ZI</Text>
                <Text style={styles.brandTitleIn}> in</Text>
              </View>

              {/* Row 2: Delivery Time with full word "minutes" */}
              <View style={styles.deliveryTimeRow}>
                <Text style={styles.bigDeliveryMinutes}>{eta.label}</Text>
                <View style={styles.lightningPill}>
                  <Zap size={11} color="#FFFFFF" strokeWidth={3} />
                  <Text style={styles.lightningText}>LIGHTNING FAST</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.avatarButton}
              onPress={onNavigateToProfile}
            >
              <User size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Location Dropdown (Filtered clean address, no plus codes) */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.addressBar}
            onPress={onOpenAddressSelector}
          >
            <View style={styles.addressMeta}>
              <Text style={styles.deliveryToLabel}>DELIVERY TO</Text>
              <View style={styles.addressNameRow}>
                <Text numberOfLines={1} style={styles.addressText}>
                  {activeAddress?.fullAddress || 'School Road, Hetauda-4, Makwanpur'}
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

        {/* 1st Position: Grocery & Kitchen Essentials (4-per-row Categories) */}
        {(() => {
          const firstSection = MAIN_SECTIONS[0];
          const sectionCats = getDeptCategories(firstSection.dept);
          if (sectionCats.length === 0) return null;
          return (
            <View key={firstSection.dept} style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>{firstSection.label}</Text>
              <View style={styles.catGrid}>
                {sectionCats.map((cat) => (
                  <CategoryCard
                    key={cat.id}
                    category={cat}
                    width={catCardWidth}
                    onPress={() => onNavigateToCategory(cat.id)}
                  />
                ))}
              </View>
            </View>
          );
        })()}

        {/* 2nd Position in Hierarchy: RESTAURANTS / FOOD */}
        <View style={styles.foodSectionBlock}>
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.foodSpotlightCard}
            onPress={onNavigateToFood}
          >
            <View style={styles.foodIconWrap}>
              <UtensilsCrossed size={26} color="#FFFFFF" strokeWidth={2.4} />
            </View>
            <View style={styles.foodCardText}>
              <View style={styles.foodHeaderRow}>
                <Text style={styles.foodCardTitle}>Restaurants & Food</Text>
                <View style={styles.foodNewBadge}>
                  <Sparkles size={11} color="#C2410C" />
                  <Text style={styles.foodNewText}>NEW</Text>
                </View>
              </View>
              <Text style={styles.foodCardSubtitle}>
                Hot meals, momos, pizzas & fresh kitchen orders
              </Text>
            </View>
            <ChevronRight size={18} color={colors.brandGreenDark} />
          </TouchableOpacity>
        </View>

        {/* Subsequent Main Sections with 4-per-row Categories */}
        {MAIN_SECTIONS.slice(1).map((section) => {
          const sectionCats = getDeptCategories(section.dept);
          if (sectionCats.length === 0) return null;
          return (
            <View key={section.dept} style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>{section.label}</Text>
              <View style={styles.catGrid}>
                {sectionCats.map((cat) => (
                  <CategoryCard
                    key={cat.id}
                    category={cat}
                    width={catCardWidth}
                    onPress={() => onNavigateToCategory(cat.id)}
                  />
                ))}
              </View>
            </View>
          );
        })}

        {/* Curated Shelf Sections: 3-IN-A-ROW PRODUCTS */}
        {SHELF_SECTIONS.map((shelf) => {
          const shelfProducts = getDeptProducts(shelf.dept);
          if (shelfProducts.length === 0) return null;
          return (
            <View key={shelf.dept} style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>{shelf.label}</Text>
              <View style={styles.productGrid3Col}>
                {shelfProducts.map((prod) => (
                  <ProductCard3Col
                    key={prod.id}
                    product={prod}
                    onPress={() => onSelectProduct(prod)}
                    width={prodCardWidth}
                  />
                ))}
              </View>
            </View>
          );
        })}

        {/* Popular Right Now Feed: 3-IN-A-ROW PRODUCTS */}
        {trendingProducts.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>Popular in Hetauda Right Now</Text>
            <View style={styles.productGrid3Col}>
              {trendingProducts.map((prod) => (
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
      <SmartLoader loading={initialLoading} />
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
    alignItems: 'flex-start',
    marginBottom: 6,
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
  lightningPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandGreen,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    gap: 4,
  },
  lightningText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.3,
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
