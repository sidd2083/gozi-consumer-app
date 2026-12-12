import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { colors } from '../constants/theme';
import { ProductCard } from '../components/ProductCard';
import { BlinkitCategoryGridSkeleton } from '../components/ShimmerSkeleton';
import { subscribeProducts } from '../services/dataService';
import { Category, Product } from '../types';

interface CategorySplitScreenProps {
  category: Category | null;
  allCategories: Category[];
  onBack: () => void;
  onSelectCategory: (id: string) => void;
  onSelectProduct?: (product: Product) => void;
}

const LEFT_RAIL_WIDTH = 84;

export const CategorySplitScreen: React.FC<CategorySplitScreenProps> = ({
  category,
  allCategories,
  onBack,
  onSelectCategory,
  onSelectProduct,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [activeSubCat, setActiveSubCat] = useState<string>('All');

  // Responsive 2-column card width inside right feed
  const columnCardWidth = Math.max(120, Math.floor((windowWidth - LEFT_RAIL_WIDTH - 24) / 2));

  useEffect(() => {
    let active = true;
    setActiveSubCat('All');
    if (category?.id) {
      setLoadingProducts(true);
      const unsub = subscribeProducts(category.id, (prods) => {
        if (active) {
          setProducts(prods || []);
          setLoadingProducts(false);
        }
      });
      return () => {
        active = false;
        unsub();
      };
    }
    setProducts([]);
    setLoadingProducts(false);
    return () => {
      active = false;
    };
  }, [category?.id]);

  const subCategories = useMemo(() => {
    const raw = Array.isArray(category?.subCategories) ? category.subCategories : [];
    const cleaned = raw.filter(
      (s): s is string => typeof s === 'string' && s.trim().length > 0 && s.trim().toLowerCase() !== 'all'
    );
    if (cleaned.length === 0) return [];
    return ['All', ...cleaned];
  }, [category]);

  const filteredProducts = useMemo(() => {
    if (activeSubCat === 'All') return products;
    return products.filter(
      (p) => p.subCategory?.trim().toLowerCase() === activeSubCat.trim().toLowerCase()
    );
  }, [products, activeSubCat]);

  const railCategories = useMemo(() => {
    if (!category) return allCategories;
    const sameSec = allCategories.filter((c) => {
      if (category.sectionId && c.sectionId) {
        return c.sectionId === category.sectionId;
      }
      if (category.department && c.department) {
        return c.department === category.department;
      }
      return false;
    });
    return sameSec.length > 0 ? sameSec : allCategories;
  }, [allCategories, category]);

  const handleProductPress = (item: Product) => {
    if (onSelectProduct) {
      onSelectProduct(item);
    }
  };

  const renderProductItem = ({ item }: { item: Product }) => (
    <ProductCard
      product={item}
      onPress={() => handleProductPress(item)}
      width={columnCardWidth}
    />
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header with Back Button */}
      <View style={styles.header}>
        <TouchableOpacity activeOpacity={0.7} onPress={onBack} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {category?.name || 'Category'}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {category?.department || ''}
          </Text>
        </View>
      </View>

      {/* Sub-Category Chips */}
      {subCategories.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
          contentContainerStyle={styles.chipContent}
        >
          {subCategories.map((sub) => {
            const isActive = sub === activeSubCat;
            return (
              <TouchableOpacity
                key={sub}
                activeOpacity={0.8}
                style={[styles.chip, isActive && styles.chipActive]}
                onPress={() => setActiveSubCat(sub)}
              >
                <Text style={[styles.chipText, isActive && styles.chipTextActive]}>{sub}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Split Rail Layout */}
      <View style={styles.splitBody}>
        {/* Left Category Rail */}
        <View style={styles.leftRail}>
          <ScrollView showsVerticalScrollIndicator={false}>
            {railCategories.map((cat) => {
              const isSelected = cat.id === category?.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  activeOpacity={0.8}
                  style={[styles.railItem, isSelected && styles.railItemSelected]}
                  onPress={() => onSelectCategory(cat.id)}
                >
                  {isSelected && <View style={styles.activeIndicator} />}
                  <Text
                    numberOfLines={2}
                    style={[styles.railText, isSelected && styles.railTextSelected]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Right 2-Column Vertical Product Grid */}
        <View style={styles.rightFeed}>
          {loadingProducts ? (
            <BlinkitCategoryGridSkeleton />
          ) : filteredProducts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No products found in this category</Text>
            </View>
          ) : (
            <FlatList
              data={filteredProducts}
              renderItem={renderProductItem}
              keyExtractor={(item) => item.id}
              numColumns={2}
              columnWrapperStyle={styles.columnWrapper}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.feedContent}
            />
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 52,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerMeta: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  chipScroll: {
    maxHeight: 44,
    backgroundColor: '#FAFAFA',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  chipContent: {
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: {
    backgroundColor: colors.brandGreen,
    borderColor: colors.brandGreen,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  splitBody: {
    flex: 1,
    flexDirection: 'row',
  },
  leftRail: {
    width: LEFT_RAIL_WIDTH,
    backgroundColor: '#F8FAFC',
    borderRightWidth: 1,
    borderRightColor: '#F1F5F9',
  },
  railItem: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  railItemSelected: {
    backgroundColor: '#FFFFFF',
  },
  activeIndicator: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    width: 3.5,
    backgroundColor: colors.brandGreen,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  railText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 13,
  },
  railTextSelected: {
    color: colors.brandGreenDark,
    fontWeight: '900',
  },
  rightFeed: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 8,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  feedContent: {
    paddingBottom: 90,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
});
