import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { UserProfile, UserAddress, AppConfig, Order } from '../types';
import { INITIAL_APP_CONFIG } from '../mock/mockData';
import {
  getActiveOrders,
  getLatestActiveOrder,
  subscribeAppConfig,
  subscribeUserOrdersState,
} from '../services/dataService';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { registerForPushNotificationsAsync } from '../services/notificationService';
import { getCachedUserSession, clearUserSession, saveUserSession } from '../services/authService';

interface AppContextType {
  user: UserProfile | null;
  activeAddress: UserAddress | null;
  appConfig: AppConfig;
  isAuthLoading: boolean;
  orders: Order[];
  activeOrders: Order[];
  latestActiveOrder: Order | null;
  ordersLoading: boolean;
  ordersError: string | null;
  ordersFromCache: boolean;
  setUser: (user: UserProfile | null) => void;
  setActiveAddress: (address: UserAddress) => void;
  logout: () => Promise<void>;
  updateUserName: (name: string) => void;
  updateUserProfile: (data: { name?: string; phone?: string; addressText?: string }) => void;
  addAddress: (address: Omit<UserAddress, 'id'>) => void;
  completeOnboarding: (user: UserProfile) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfig>(INITIAL_APP_CONFIG);
  const [activeAddress, setActiveAddressState] = useState<UserAddress | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ordersFromCache, setOrdersFromCache] = useState(false);

  // Load session from AsyncStorage
  useEffect(() => {
    async function initSession() {
      try {
        const cached = await getCachedUserSession();
        if (cached && cached.name && cached.addresses && cached.addresses.length > 0) {
          setUserState(cached);
          const defaultAddr = cached.addresses.find(a => a.id === cached.defaultAddressId) || cached.addresses[0];
          setActiveAddressState(defaultAddr);
        } else {
          setUserState(null);
          setActiveAddressState(null);
        }
      } catch (e) {
        console.warn('Session init error:', e);
      } finally {
        setIsAuthLoading(false);
      }
    }
    initSession();
  }, []);

  // Subscribe to App Config (delivery fee, store coords)
  useEffect(() => {
    const unsubscribe = subscribeAppConfig((cfg) => {
      setAppConfig(cfg);
    });
    return () => unsubscribe();
  }, []);

  // Request default notifications & save device push token for ALL users (signed-in or guest)
  useEffect(() => {
    registerForPushNotificationsAsync()
      .then((token) => {
        if (!token || !db) return;
        const docId = user?.uid
          ? user.uid
          : `device_${token.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)}`;
        setDoc(
          doc(db, 'users', docId),
          {
            id: docId,
            expoPushToken: token,
            notificationsEnabled: true,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ).catch(() => {});
      })
      .catch(() => {});
  }, [user?.uid]);

  // Persistent real-time user orders stream held at AppContext level so tab/screen switches never lose active orders
  useEffect(() => {
    if (!user?.uid) {
      setOrders([]);
      setOrdersLoading(false);
      setOrdersError(null);
      setOrdersFromCache(false);
      return;
    }

    setOrdersLoading(true);
    const unsub = subscribeUserOrdersState(user.uid, (state) => {
      setOrders(state.orders);
      setOrdersLoading(state.loading);
      setOrdersError(state.error);
      setOrdersFromCache(state.fromCache);
    });
    return () => unsub();
  }, [user?.uid]);

  const activeOrders = useMemo(() => getActiveOrders(orders), [orders]);
  const latestActiveOrder = useMemo(() => getLatestActiveOrder(orders), [orders]);

  const setActiveAddress = (address: UserAddress) => {
    setActiveAddressState(address);
  };

  const completeOnboarding = async (newUser: UserProfile) => {
    setUserState(newUser);
    const primary = newUser.addresses[0] || null;
    setActiveAddressState(primary);
    await saveUserSession(newUser);
  };

  const logout = async () => {
    await clearUserSession();
    setUserState(null);
    setActiveAddressState(null);
  };

  const updateUserName = (name: string) => {
    if (user) {
      const updated = { ...user, name };
      setUserState(updated);
      saveUserSession(updated);
    }
  };

  const updateUserProfile = (data: { name?: string; phone?: string; addressText?: string }) => {
    if (!user) return;
    let updatedAddresses = [...user.addresses];
    if (data.addressText && data.addressText.trim()) {
      if (updatedAddresses.length > 0) {
        updatedAddresses[0] = {
          ...updatedAddresses[0],
          fullAddress: data.addressText.trim(),
        };
      } else {
        const newAddr: UserAddress = {
          id: 'addr-' + Date.now(),
          label: 'Home',
          fullAddress: data.addressText.trim(),
          landmark: '',
          lat: 27.421278,
          lng: 85.042722,
        };
        updatedAddresses = [newAddr];
      }
      if (activeAddress) {
        setActiveAddressState({
          ...activeAddress,
          fullAddress: data.addressText.trim(),
        });
      } else if (updatedAddresses[0]) {
        setActiveAddressState(updatedAddresses[0]);
      }
    }

    const updated: UserProfile = {
      ...user,
      name: data.name?.trim() || user.name,
      phone: data.phone?.trim() || user.phone,
      addresses: updatedAddresses,
    };
    setUserState(updated);
    saveUserSession(updated);
  };

  const addAddress = (addressData: Omit<UserAddress, 'id'>) => {
    if (!user) return;
    const newAddr: UserAddress = {
      ...addressData,
      id: 'addr-' + Date.now(),
    };
    const updated = {
      ...user,
      addresses: [...user.addresses, newAddr],
    };
    setUserState(updated);
    setActiveAddressState(newAddr);
    saveUserSession(updated);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        activeAddress,
        appConfig,
        isAuthLoading,
        orders,
        activeOrders,
        latestActiveOrder,
        ordersLoading,
        ordersError,
        ordersFromCache,
        setUser: setUserState,
        setActiveAddress,
        logout,
        updateUserName,
        updateUserProfile,
        addAddress,
        completeOnboarding,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppContextProvider');
  }
  return context;
};
