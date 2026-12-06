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

  // Responsive Blinkit-scale 4-column grid on mobile (5-6 on wider tablets)
  const cols = windowWidth >= 768 ? 6 : windowWidth >= 560 ? 5 : 4;
  const gap = 8;
  const horizontalPadding = 24;
  const defaultWidth = Math.floor((windowWidth - horizontalPadding - gap * (cols - 1)) / cols);
  const cardWidth = width || defaultWidth;
  const imageHeight = Math.round(cardWidth * 0.98);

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
              <ShoppingBag size={22} color={colors.brandGreen} strokeWidth={2.2} />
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
    marginBottom: 10,
  },
  imageBox: {
    width: '100%',
    backgroundColor: '#F2F7F6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5ECEA',
    padding: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  categoryImage: {
    width: '100%',
    height: '100%',
    borderRadius: 9,
  },
  fallbackSurface: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F0FAF7',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryName: {
    marginTop: 5,
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 14,
    minHeight: 28,
    paddingHorizontal: 1,
    letterSpacing: -0.1,
  },
});
