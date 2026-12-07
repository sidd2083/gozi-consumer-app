import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
  useWindowDimensions,
  SafeAreaView,
  Platform,
} from 'react-native';
import { ArrowLeft, Minus, Plus, ShieldCheck, Clock, Package } from 'lucide-react-native';
import { Product } from '../types';
import { colors } from '../constants/theme';
import { useCart } from '../context/CartContext';
import { toSafeNumber, toSafePositiveInt } from '../utils/numberUtils';

interface ProductScreenProps {
  product: Product;
  onBack: () => void;
  onNavigateToCart?: () => void;
}

export const ProductScreen: React.FC<ProductScreenProps> = ({
  product,
  onBack,
  onNavigateToCart,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { getItemQuantity, addToCart, removeFromCart } = useCart();

  if (!product) return null;

  const quantity = toSafePositiveInt(getItemQuantity(product.id), 0);
  const safeMrp = toSafeNumber(product.mrp, 0);
  const safeSellingPrice = toSafeNumber(product.sellingPrice, 0);
  const hasDiscount = safeMrp > safeSellingPrice && safeMrp > 0;
  const primaryImage = Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : null;

  // Responsive image stage height
  const stageHeight = Math.min(Math.round(windowWidth * 0.72), Math.round(windowHeight * 0.38), 340);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Top Header Bar with Back Arrow */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <ArrowLeft size={22} color={colors.textPrimary} strokeWidth={2.5} />
        </TouchableOpacity>

        <Text numberOfLines={1} style={styles.topBarTitle}>
          {product.name}
        </Text>

        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Product Image Stage */}
        <View style={[styles.imageStage, { height: stageHeight }]}>
          {primaryImage ? (
            <Image
              source={{ uri: primaryImage }}
              style={styles.productImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.noImagePlaceholder}>
              <Package size={52} color="#CBD5E1" strokeWidth={1.5} />
              <Text style={styles.noImageText}>No image preview</Text>
            </View>
          )}

          {hasDiscount && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>
                {product.discountPercent || Math.round((((product.mrp - product.sellingPrice) / product.mrp) * 100))}% OFF
              </Text>
            </View>
          )}
        </View>

        {/* Product Information Body */}
        <View style={styles.contentBody}>
          {/* Unit Badge */}
          <View style={styles.badgeRow}>
            <View style={styles.unitBadge}>
              <Text style={styles.unitText}>{product.unit || '1 Pack'}</Text>
            </View>
          </View>

          {/* Product Name */}
          <Text style={styles.productTitle}>{product.name}</Text>

          {/* Pricing */}
          <View style={styles.priceContainer}>
            <Text style={styles.sellingPrice}>Rs. {safeSellingPrice}</Text>
            {hasDiscount && (
              <Text style={styles.mrpPrice}>MRP Rs. {safeMrp}</Text>
            )}
            <Text style={styles.taxInclusive}>(Inclusive of all taxes)</Text>
          </View>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Product Highlights */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>Product Details</Text>
            <Text style={styles.descriptionText}>
              {product.description ||
                'High-quality product stocked in our temperature-controlled Gozi dark store in Hetauda. Inspected for freshness and delivered directly to your doorstep in minutes.'}
            </Text>
          </View>

          {/* Assurance Guarantee */}
          <View style={styles.guaranteeBox}>
            <View style={styles.guaranteeRow}>
              <ShieldCheck size={20} color={colors.brandGreen} strokeWidth={2.4} />
              <View style={styles.guaranteeTextWrap}>
                <Text style={styles.guaranteeTitle}>Gozi Quality Guarantee</Text>
                <Text style={styles.guaranteeSubtitle}>
                  100% genuine products directly sourced from verified distributors.
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating Bottom Sticky Action Bar */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomPriceWrap}>
          <Text style={styles.bottomPriceLabel}>Total Price</Text>
          <Text style={styles.bottomPriceValue}>
            Rs. {safeSellingPrice * (quantity > 0 ? quantity : 1)}
          </Text>
        </View>

        {quantity === 0 ? (
          <TouchableOpacity
            style={styles.addButton}
            activeOpacity={0.85}
            onPress={() => addToCart(product)}
          >
            <Text style={styles.addButtonText}>Add to Cart</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.quantityControl}>
            <TouchableOpacity
              style={styles.qtyBtn}
              activeOpacity={0.7}
              onPress={() => removeFromCart(product.id)}
            >
              <Minus size={16} color="#FFFFFF" strokeWidth={2.5} />
            </TouchableOpacity>
            <Text style={styles.qtyCount}>{quantity}</Text>
            <TouchableOpacity
              style={styles.qtyBtn}
              activeOpacity={0.7}
              onPress={() => addToCart(product)}
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    paddingHorizontal: 8,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  imageStage: {
    width: '100%',
    backgroundColor: '#FAFAFA',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  productImage: {
    width: '82%',
    height: '82%',
  },
  noImagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  noImageText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  discountBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: colors.brandOrange,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 8,
  },
  discountText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  contentBody: {
    padding: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  unitBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  unitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  deliveryText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.brandGreenDark,
    letterSpacing: 0.4,
  },
  productTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 25,
    marginBottom: 6,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 4,
  },
  sellingPrice: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  mrpPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  taxInclusive: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 16,
  },
  sectionBlock: {
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  descriptionText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#475569',
    fontWeight: '500',
  },
  guaranteeBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 16,
    padding: 14,
    marginTop: 10,
  },
  guaranteeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  guaranteeTextWrap: {
    flex: 1,
  },
  guaranteeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#166534',
  },
  guaranteeSubtitle: {
    fontSize: 11,
    color: '#15803D',
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 16,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 8,
  },
  bottomPriceWrap: {
    flex: 1,
  },
  bottomPriceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  bottomPriceValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  addButton: {
    backgroundColor: colors.brandGreen,
    paddingVertical: 13,
    paddingHorizontal: 30,
    borderRadius: 16,
    shadowColor: colors.brandGreen,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  addButtonText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  quantityControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandGreen,
    borderRadius: 16,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  qtyBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyCount: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    minWidth: 28,
    textAlign: 'center',
  },
});
