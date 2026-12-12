import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { OrderStatus } from '../types';

// Set global notification presentation behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Request notification permissions
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Gozi Updates & Offers',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#16A34A',
        sound: 'default',
      }).catch(() => {});
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[Gozi Notifications] Permission not granted');
      return null;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync().catch(() => null);
    return tokenData?.data || null;
  } catch (e) {
    console.warn('[Gozi Notifications] Push registration error:', e);
    return null;
  }
}

/**
 * Trigger local notification on order status transition
 */
export async function triggerOrderStatusNotification(orderNumber: string, status: OrderStatus) {
  if (Platform.OS === 'web') return;

  const messages: Partial<Record<OrderStatus, { title: string; body: string }>> = {
    pending_admin_approval: {
      title: 'Order Placed!',
      body: `Your Gozi order #${orderNumber} has been received and is awaiting confirmation.`,
    },
    pending_shop_acceptance: {
      title: 'Order Approved!',
      body: `Gozi Store is confirming your order #${orderNumber}.`,
    },
    pending: {
      title: 'Order Confirmed!',
      body: `Your Gozi order #${orderNumber} has been received by Gozi Store.`,
    },
    finding_shops: {
      title: 'Processing Your Order',
      body: `Preparing your order #${orderNumber} at Gozi Store.`,
    },
    pending_acceptance: {
      title: 'Confirming Your Order',
      body: `Gozi Store is confirming your order #${orderNumber}.`,
    },
    shop_accepted: {
      title: 'Order Confirmed!',
      body: `Gozi Store confirmed order #${orderNumber}.`,
    },
    preparing: {
      title: 'Preparing Your Order',
      body: `Gozi Store is preparing items for #${orderNumber}.`,
    },
    packed: {
      title: 'Order Packed!',
      body: `Order #${orderNumber} is packed and waiting for rider pickup.`,
    },
    queued_for_rider: {
      title: 'Queued for Next Rider',
      body: `Order #${orderNumber} is queued and will be assigned to the next available rider.`,
    },
    waiting_for_rider: {
      title: 'Waiting for Rider',
      body: `Order #${orderNumber} is packed and awaiting rider assignment.`,
    },
    needs_admin_intervention: {
      title: 'Confirming Fulfillment',
      body: `Our team is confirming fulfillment for #${orderNumber}.`,
    },
    placed: {
      title: 'Order Placed!',
      body: `Your Gozi order #${orderNumber} has been received by the store.`,
    },
    packing: {
      title: 'Packing Your Items',
      body: `Store team is carefully packing your items.`,
    },
    ready_to_deliver: {
      title: 'Ready for Pickup',
      body: `Your order #${orderNumber} is packed and ready for rider pickup.`,
    },
    rider_assigned: {
      title: 'Rider Assigned!',
      body: `A rider has been assigned to pick up order #${orderNumber}.`,
    },
    handover: {
      title: 'Out for Delivery!',
      body: `Your rider is on the way with your order. Arriving in minutes!`,
    },
    picked_up: {
      title: 'Order Picked Up!',
      body: `Your rider picked up order #${orderNumber} and is heading to you.`,
    },
    on_the_way: {
      title: 'On The Way!',
      body: `Your rider is heading to your delivery location.`,
    },
    out_for_delivery: {
      title: 'On The Way!',
      body: `Your rider picked up order #${orderNumber} and is on the way to you.`,
    },
    reached: {
      title: 'Rider Arrived!',
      body: `Your rider is at your gate. Please be ready with cash (COD).`,
    },
    delivered: {
      title: 'Delivered Successfully!',
      body: `Your order has been delivered. Enjoy fresh groceries from Gozi!`,
    },
    cancelled: {
      title: 'Order Cancelled',
      body: `Your order #${orderNumber} was cancelled.`,
    },
    rejected: {
      title: 'Order Rejected',
      body: `Order #${orderNumber} could not be accepted.`,
    },
    failed: {
      title: 'Order Failed',
      body: `Order #${orderNumber} could not be fulfilled.`,
    },
  };

  const notificationContent = messages[status];
  if (!notificationContent) return;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: notificationContent.title,
        body: notificationContent.body,
        sound: true,
        data: { orderNumber, status },
      },
      trigger: null, // Send immediately
    });
  } catch (e) {
    console.warn('[Gozi Notifications] Failed to schedule notification:', e);
  }
}
