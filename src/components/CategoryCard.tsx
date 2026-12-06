import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { ShoppingBag } from 'lucide-react-native';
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

  useEffect(() => {
    setImgFailed(false);
  }, [category.imageUrl]);

  const hasImage = !!category.imageUrl && !imgFailed;

  // Responsive Blinkit-scale grid: 3 large prominent columns on mobile, 4-5 on wider screens
  const cols = windowWidth >= 768 ? 5 : windowWidth >= 560 ? 4 : 3;
  const gap = 10;
  const horizontalPadding = 24;
  const defaultWidth = Math.floor((windowWidth - horizontalPadding - gap * (cols - 1)) / cols);
  const cardWidth = width || defaultWidth;
  const imageHeight = Math.round(cardWidth * 0.96);

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      style={[styles.tileWrapper, { width: cardWidth }]}
    >
      {/* Full-bleed edge-to-edge Category Image Container */}
      <View style={[styles.imageBox, { height: imageHeight }]}>
        {hasImage ? (
          <Image
            source={{ uri: category.imageUrl }}
            style={styles.categoryImage}
            resizeMode="cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View style={styles.fallbackSurface}>
            <View style={styles.fallbackIconCircle}>
              <ShoppingBag size={26} color={colors.brandGreen} strokeWidth={2.2} />
            </View>
          </View>
        )}
      </View>

      {/* Clearly readable Category Name */}
      <Text numberOfLines={2} style={styles.categoryName}>
        {category.name}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  tileWrapper: {
    alignItems: 'center',
    marginBottom: 12,
  },
  imageBox: {
    width: '100%',
    backgroundColor: '#F0FAF7',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  categoryImage: {
    width: '100%',
    height: '100%',
  },
  fallbackSurface: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F0FAF7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryName: {
    marginTop: 7,
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 16,
    minHeight: 32,
    paddingHorizontal: 2,
    letterSpacing: -0.1,
  },
});
