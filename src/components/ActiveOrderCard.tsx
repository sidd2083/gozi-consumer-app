import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  Bike,
  Clock,
  ChevronRight,
  Store,
  Package,
  AlertCircle,
  WifiOff,
} from 'lucide-react-native';
import { colors } from '../constants/theme';
import { Order } from '../types';
import { getOrderStageDisplay } from '../utils/orderStateMachine';
import { toSafeNumber } from '../utils/numberUtils';

interface ActiveOrderCardProps {
  activeOrders: Order[];
  loading: boolean;
  error: string | null;
  fromCache: boolean;
  fallbackEtaMinutes?: number;
  onTrackOrder: (orderId: string) => void;
}

export const ActiveOrderCard: React.FC<ActiveOrderCardProps> = ({
  activeOrders,
  loading,
  error,
  fromCache,
  fallbackEtaMinutes = 12,
  onTrackOrder,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (loading && activeOrders.length === 0) {
    return (
      <View style={styles.wrapper}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={colors.brandGreen} />
          <Text style={styles.loadingText}>Checking active orders...</Text>
        </View>
      </View>
    );
  }

  if (activeOrders.length === 0) {
    if (error) {
      return (
        <View style={styles.wrapper}>
          <View style={styles.reconnectCard}>
            <WifiOff size={16} color="#B45309" />
            <Text style={styles.reconnectText}>{error}</Text>
          </View>
        </View>
      );
    }
    return null;
  }

  const safeIdx = selectedIndex < activeOrders.length ? selectedIndex : 0;
  const order = activeOrders[safeIdx];
  const stageInfo = getOrderStageDisplay(
    order.status,
    order.fulfillmentStage,
    order.cancelReason,
    order.failureReason
  );

  const itemsCount = (order.items || []).reduce((acc, it) => acc + (it.qty || 1), 0);
  const itemsPreview = (order.items || [])
    .slice(0, 2)
    .map((it) => `${it.qty}x ${it.name}`)
    .join(', ');
  const extraItemsCount = Math.max(0, (order.items || []).length - 2);

  const shopNames =
    order.pickupStops && order.pickupStops.length > 0
      ? order.pickupStops.map((s) => s.shopName).join(' • ')
      : Array.from(new Set((order.items || []).map((i) => i.shopName).filter(Boolean))).join(
          ' • '
        );

  const riderName = order.riderName || order.riderDetails?.name || order.rider?.name || null;
  const etaMins = toSafeNumber(order.deliveryEtaMinutes, fallbackEtaMinutes);

  return (
    <View style={styles.wrapper}>
      {activeOrders.length > 1 && (
        <View style={styles.multiHeader}>
          <Text style={styles.multiLabel}>
            {activeOrders.length} Active Orders
          </Text>
          <View style={styles.multiTabs}>
            {activeOrders.slice(0, 3).map((ao, idx) => (
              <TouchableOpacity
                key={ao.id}
                onPress={() => setSelectedIndex(idx)}
                style={[
                  styles.multiPill,
                  safeIdx === idx && styles.multiPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.multiPillText,
                    safeIdx === idx && styles.multiPillTextActive,
                  ]}
                >
                  #{ao.orderNumber}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <TouchableOpacity
        activeOpacity={0.92}
        style={[
          styles.card,
          stageInfo.isAttention && styles.cardAttention,
        ]}
        onPress={() => onTrackOrder(order.id)}
      >
        {/* Top Row: Order ID, LIVE status badge & ETA */}
        <View style={styles.topRow}>
          <View style={styles.orderIdWrap}>
            <View
              style={[
                styles.iconCircle,
                stageInfo.isAttention && { backgroundColor: '#D97706' },
              ]}
            >
              {stageInfo.isAttention ? (
                <AlertCircle size={18} color="#FFFFFF" strokeWidth={2.5} />
              ) : (
                <Bike size={18} color="#FFFFFF" strokeWidth={2.5} />
              )}
            </View>
            <View>
              <View style={styles.idBadgeRow}>
                <Text style={styles.orderIdText}>Order #{order.orderNumber}</Text>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>
                    {fromCache || error ? 'SYNCING' : 'LIVE'}
                  </Text>
                </View>
              </View>
              <Text style={styles.statusTitle}>{stageInfo.title}</Text>
            </View>
          </View>

          <View style={styles.etaPill}>
            <Clock size={12} color={colors.brandGreenDark} />
            <Text style={styles.etaText}>~{etaMins} min</Text>
          </View>
        </View>

        {/* Progress Steps */}
        <View style={styles.progressTrack}>
          {['Placed', 'Packing', 'On Way', 'Arriving'].map((step, idx) => {
            const done = idx <= stageInfo.stepIndex;
            return (
              <View key={step} style={styles.progressStep}>
                <View
                  style={[
                    styles.progressBarSeg,
                    done && styles.progressBarSegDone,
                  ]}
                />
              </View>
            );
          })}
        </View>

        {/* Products & Total */}
        <View style={styles.detailsBox}>
          <View style={styles.detailRow}>
            <Package size={13} color="#475569" />
            <Text numberOfLines={1} style={styles.itemsText}>
              {itemsPreview}
              {extraItemsCount > 0 ? ` +${extraItemsCount} more` : ''} ({itemsCount}{' '}
              {itemsCount === 1 ? 'item' : 'items'})
            </Text>
            <Text style={styles.totalText}>
              Rs. {toSafeNumber(order.bill?.grandTotal, 0)}
            </Text>
          </View>

          {!!shopNames && (
            <View style={styles.detailRow}>
              <Store size={13} color="#047857" />
              <Text numberOfLines={1} style={styles.metaText}>
                Shop: {shopNames}
              </Text>
            </View>
          )}

          {riderName && (
            <View style={styles.detailRow}>
              <Bike size={13} color="#1D4ED8" />
              <Text numberOfLines={1} style={styles.metaText}>
                Rider: {riderName}
                {order.riderPhone ? ` (${order.riderPhone})` : ''}
              </Text>
            </View>
          )}
        </View>

        {/* Footer CTA */}
        <View style={styles.footerRow}>
          <Text numberOfLines={1} style={styles.subtitleText}>
            {stageInfo.subtitle}
          </Text>
          <View style={styles.trackCta}>
            <Text style={styles.trackCtaText}>Track Order</Text>
            <ChevronRight size={14} color="#FFFFFF" strokeWidth={2.8} />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
    marginTop: 12,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#F0FAF7',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brandGreenDark,
  },
  reconnectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  reconnectText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    flex: 1,
  },
  multiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  multiLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  multiTabs: {
    flexDirection: 'row',
    gap: 6,
  },
  multiPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  multiPillActive: {
    backgroundColor: colors.brandGreen,
    borderColor: colors.brandGreen,
  },
  multiPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
  },
  multiPillTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#F0FAF7',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 18,
    padding: 13,
    shadowColor: colors.brandGreen,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardAttention: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  orderIdWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brandGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orderIdText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#047857',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#EA580C',
  },
  liveText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#C2410C',
  },
  statusTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 1,
  },
  etaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  etaText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.brandGreenDark,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 10,
    marginBottom: 10,
  },
  progressStep: {
    flex: 1,
  },
  progressBarSeg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1FAE5',
  },
  progressBarSegDone: {
    backgroundColor: colors.brandGreen,
  },
  detailsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemsText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  totalText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  metaText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
  },
  subtitleText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#065F46',
  },
  trackCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.brandGreen,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  trackCtaText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
