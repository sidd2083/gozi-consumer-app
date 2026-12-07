import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, StatusBar, useWindowDimensions } from 'react-native';
import { colors } from '../constants/theme';
import { CategoryCard } from '../components/CategoryCard';
import { CategorySplitScreen } from './CategorySplitScreen';
import { subscribeCategories, subscribeSections } from '../services/dataService';
import { Category, DepartmentName, Product, StoreSection } from '../types';

interface CategoriesTabScreenProps {
  initialCategoryId?: string;
  onClearInitialCategory?: () => void;
  onSelectProduct?: (product: Product) => void;
}

const SECTION_DEPTS: { dept: DepartmentName; label: string }[] = [
  { dept: 'Grocery & Kitchen', label: 'Grocery & Kitchen' },
  { dept: 'Snacks & Drinks', label: 'Snacks & Drinks' },
  { dept: 'Liquors & Smokes', label: 'Liquors & Smokes' },
  { dept: 'Beauty & Personal Care', label: 'Beauty & Personal Care' },
  { dept: 'Household Essentials & Stationery', label: 'Household Essentials' },
];

const SCREEN_PADDING = 12;

export const CategoriesTabScreen: React.FC<CategoriesTabScreenProps> = ({
  initialCategoryId,
  onClearInitialCategory,
  onSelectProduct,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [drillCategoryId, setDrillCategoryId] = useState<string | null>(initialCategoryId || null);

  // Responsive 4-in-a-row column calculation on mobile (5-6 on tablets)
  const catCols = windowWidth >= 768 ? 6 : windowWidth >= 560 ? 5 : 4;
  const catGap = 8;
  const catCardWidth = Math.max(
    64,
    Math.floor((windowWidth - SCREEN_PADDING * 2 - catGap * (catCols - 1)) / catCols)
  );

  useEffect(() => {
    let active = true;
    const unsubSecs = subscribeSections((secs) => {
      if (active) setSections(secs);
    });
    const unsub = subscribeCategories((cats) => {
      if (active) setCategories(cats);
    });
    return () => {
      active = false;
      unsubSecs();
      unsub();
    };
  }, []);

  useEffect(() => {
    setDrillCategoryId(initialCategoryId || null);
  }, [initialCategoryId]);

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
      sectionOrderByName.set((s.name || '').toLowerCase().trim(), orderVal);
      sectionNameById.set(s.id, s.name || '');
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

  // If a category is drilled into, show split view (after all hooks so hook order never changes on back)
  if (drillCategoryId) {
    const activeCat = categories.find((c) => c.id === drillCategoryId);
    return (
      <CategorySplitScreen
        category={activeCat || null}
        allCategories={categories}
        onBack={() => {
          setDrillCategoryId(null);
          onClearInitialCategory?.();
        }}
        onSelectCategory={(id) => setDrillCategoryId(id)}
        onSelectProduct={onSelectProduct}
      />
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>All Categories</Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {groupedCategories.map((section) => {
          return (
            <View key={section.label} style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>{section.label}</Text>
              <View style={styles.catGrid}>
                {section.cats.map((cat) => (
                  <CategoryCard
                    key={cat.id}
                    category={cat}
                    width={catCardWidth}
                    onPress={() => setDrillCategoryId(cat.id)}
                  />
                ))}
              </View>
            </View>
          );
        })}
        <View style={{ height: 110 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 52,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  sectionBlock: {
    paddingHorizontal: SCREEN_PADDING,
    marginTop: 18,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 10,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
