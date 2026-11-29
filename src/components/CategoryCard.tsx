import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { colors } from '../constants/theme';
import { Category } from '../types';

interface CategoryCardProps {
  category: Category;
  onPress: () => void;
  width?: number;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  onPress,
  width,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const [imgFailed, setImgFailed] = useState(false);
  const hasImage = !!category.imageUrl && !imgFailed;

  // Responsive 4-in-a-row default calculation (12px padding each side, 8px gap between 4 items)
  const defaultWidth = Math.floor((windowWidth - 24 - 24) / 4);
  const cardWidth = width || defaultWidth;

  return (
    <TouchableOpacity
      activeOpacity={0.78}
      onPress={onPress}
      style={[styles.tileWrapper, { width: cardWidth }]}
    >
      {/* Category Image Box: Clean White Surface */}
      <View style={[styles.imageBox, { height: cardWidth }]}>
        {hasImage ? (
          <Image
            source={{ uri: category.imageUrl }}
            style={styles.categoryImage}
            resizeMode="contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View style={styles.cleanWhiteSurface} />
        )}
      </View>

      {/* Category Name: Always Below the Box */}
      <Text numberOfLines={2} style={styles.categoryName}>
        {category.name}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  tileWrapper: {
    alignItems: 'center',
    marginBottom: 10,
  },
  imageBox: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cleanWhiteSurface: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  categoryImage: {
    width: '88%',
    height: '88%',
  },
  categoryName: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 14,
    minHeight: 28,
    paddingHorizontal: 2,
  },
});
