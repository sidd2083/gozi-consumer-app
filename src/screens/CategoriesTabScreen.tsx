import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, StatusBar, useWindowDimensions } from 'react-native';
import { colors } from '../constants/theme';
import { CategoryCard } from '../components/CategoryCard';
import { CategorySplitScreen } from './CategorySplitScreen';
import { subscribeCategories } from '../services/dataService';
import { Category, DepartmentName, Product } from '../types';

interface CategoriesTabScreenProps {
  initialCategoryId?: string;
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
  onSelectProduct,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const [categories, setCategories] = useState<Category[]>([]);
  const [drillCategoryId, setDrillCategoryId] = useState<string | null>(initialCategoryId || null);

  // Responsive 3-in-a-row column calculation on mobile (4-5 on tablets)
  const catCols = windowWidth >= 768 ? 5 : windowWidth >= 560 ? 4 : 3;
  const catGap = 10;
  const catCardWidth = Math.floor((windowWidth - SCREEN_PADDING * 2 - catGap * (catCols - 1)) / catCols);

  useEffect(() => {
    const unsub = subscribeCategories((cats) => setCategories(cats));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (initialCategoryId) setDrillCategoryId(initialCategoryId);
  }, [initialCategoryId]);

  // If a category is drilled into, show split view
  if (drillCategoryId) {
    const activeCat = categories.find((c) => c.id === drillCategoryId);
    return (
      <CategorySplitScreen
        category={activeCat || null}
        allCategories={categories}
        onBack={() => setDrillCategoryId(null)}
        onSelectCategory={(id) => setDrillCategoryId(id)}
        onSelectProduct={onSelectProduct}
      />
    );
  }

  const groupedCategories = useMemo(() => {
    const groups: { [key: string]: Category[] } = {};
    categories.forEach((cat) => {
      const sec = cat.sectionName || cat.department || 'All Categories';
      if (!groups[sec]) groups[sec] = [];
      groups[sec].push(cat);
    });
    return Object.entries(groups).map(([label, cats]) => ({
      label,
      cats,
    }));
  }, [categories]);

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
    gap: 10,
  },
});
