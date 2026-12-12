import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
  BackHandler,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppContextProvider, useApp } from './src/context/AppContext';
import { CartProvider } from './src/context/CartContext';
import { SplashScreen } from './src/screens/SplashScreen';
import { OnboardingFlow } from './src/screens/OnboardingFlow';
import { HomeScreen } from './src/screens/HomeScreen';
import { CategoriesTabScreen } from './src/screens/CategoriesTabScreen';
import { OrdersTabScreen } from './src/screens/OrdersTabScreen';
import { CartScreen } from './src/screens/CartScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { OrderTrackingScreen } from './src/screens/OrderTrackingScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ProductScreen } from './src/screens/ProductScreen';
import { ShellSectionScreen } from './src/screens/ShellSectionScreen';
import { AddressSelectorModal } from './src/components/AddressSelectorModal';
import { BottomNavBar, TabName } from './src/components/BottomNavBar';
import { FloatingCartBar } from './src/components/FloatingCartBar';
import { PageTransitionView } from './src/components/PageTransition';
import { colors } from './src/constants/theme';
import { Product } from './src/types';

function MainAppShell() {
  const { user, isAuthLoading } = useApp();
  const insets = useSafeAreaInsets();
  const [tabHistory, setTabHistory] = useState<TabName[]>([]);

  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<TabName>('home');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [categoryFromHome, setCategoryFromHome] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeSectionShell, setActiveSectionShell] = useState<{ title: string; subtitle: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [navDirection, setNavDirection] = useState<'forward' | 'back' | 'fade'>('fade');

  // Step-by-step Back Navigation (Android Hardware Back + Web popstate)
  const handleStepBack = (): boolean => {
    if (addressModalVisible) {
      setAddressModalVisible(false);
      return true;
    }
    if (selectedProduct) {
      setNavDirection('back');
      setSelectedProduct(null);
      return true;
    }
    if (profileOpen) {
      setNavDirection('back');
      setProfileOpen(false);
      return true;
    }
    if (searchOpen) {
      setNavDirection('back');
      setSearchOpen(false);
      return true;
    }
    if (trackingOrderId) {
      setNavDirection('back');
      setTrackingOrderId(null);
      return true;
    }
    if (activeSectionShell) {
      setNavDirection('back');
      setActiveSectionShell(null);
      return true;
    }
    if (activeTab === 'categories' && selectedCategoryId) {
      setNavDirection('back');
      setSelectedCategoryId('');
      if (categoryFromHome) {
        setCategoryFromHome(false);
        setTabHistory((h) => (h[h.length - 1] === 'home' ? h.slice(0, -1) : h));
        setActiveTab('home');
      }
      return true;
    }
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setNavDirection('back');
      setTabHistory((h) => h.slice(0, -1));
      setActiveTab(prevTab);
      return true;
    }
    if (activeTab !== 'home') {
      setNavDirection('back');
      setActiveTab('home');
      return true;
    }

    if (Platform.OS !== 'web') {
      Alert.alert(
        'Exit Gozi',
        'Are you sure you want to close the app?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Close App', style: 'destructive', onPress: () => BackHandler.exitApp() },
        ],
        { cancelable: true }
      );
      return true;
    }
    return false;
  };

  const handleStepBackRef = useRef(handleStepBack);
  handleStepBackRef.current = handleStepBack;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () =>
      handleStepBackRef.current()
    );
    return () => sub.remove();
  }, []);

  const prevHasOverlayRef = useRef(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const hasOverlay =
      addressModalVisible ||
      !!selectedProduct ||
      profileOpen ||
      searchOpen ||
      !!trackingOrderId ||
      !!activeSectionShell ||
      (activeTab === 'categories' && !!selectedCategoryId) ||
      activeTab !== 'home';

    if (hasOverlay && !prevHasOverlayRef.current) {
      window.history.pushState({ goziNav: true }, '');
    }
    prevHasOverlayRef.current = hasOverlay;
  }, [
    addressModalVisible,
    selectedProduct,
    profileOpen,
    searchOpen,
    trackingOrderId,
    activeSectionShell,
    activeTab,
    selectedCategoryId,
  ]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onPopState = () => {
      handleStepBackRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll Reactive Dock Animation (Zepto Style)
  const dockAnim = useRef(new Animated.Value(0)).current;
  const lastScrollY = useRef(0);
  const isDockHidden = useRef(false);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const currentY = event.nativeEvent.contentOffset.y;
    const diff = currentY - lastScrollY.current;

    if (currentY > 60) {
      if (diff > 8 && !isDockHidden.current) {
        isDockHidden.current = true;
        Animated.timing(dockAnim, {
          toValue: 100,
          duration: 220,
          useNativeDriver: true,
        }).start();
      } else if (diff < -8 && isDockHidden.current) {
        isDockHidden.current = false;
        Animated.timing(dockAnim, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }).start();
      }
    } else if (isDockHidden.current) {
      isDockHidden.current = false;
      Animated.timing(dockAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }

    lastScrollY.current = currentY;
  };

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  if (isAuthLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  if (!user || !user.name || !user.addresses || user.addresses.length === 0) {
    return <OnboardingFlow onSuccess={() => setActiveTab('home')} />;
  }

  // Dedicated Product Page (Hides bottom menu completely)
  if (selectedProduct) {
    return (
      <PageTransitionView key={`product-${selectedProduct.id}`} direction="forward">
        <ProductScreen
          product={selectedProduct}
          onBack={() => {
            setNavDirection('back');
            setSelectedProduct(null);
          }}
          onNavigateToCart={() => {
            setNavDirection('forward');
            setSelectedProduct(null);
            setActiveTab('cart');
          }}
        />
      </PageTransitionView>
    );
  }

  if (profileOpen) {
    return (
      <PageTransitionView key="profile" direction="forward">
        <ProfileScreen
          onBack={() => {
            setNavDirection('back');
            setProfileOpen(false);
          }}
          onNavigateToTracking={(orderId: string) => {
            setNavDirection('forward');
            setProfileOpen(false);
            setTrackingOrderId(orderId);
          }}
          onNavigateToAddresses={() => setAddressModalVisible(true)}
        />
      </PageTransitionView>
    );
  }

  if (searchOpen) {
    return (
      <PageTransitionView key="search" direction="forward">
        <SearchScreen
          onBack={() => {
            setNavDirection('back');
            setSearchOpen(false);
          }}
          onNavigateToCart={() => {
            setNavDirection('forward');
            setSearchOpen(false);
            setActiveTab('cart');
          }}
        />
      </PageTransitionView>
    );
  }

  if (trackingOrderId) {
    return (
      <PageTransitionView key={`tracking-${trackingOrderId}`} direction="forward">
        <OrderTrackingScreen
          orderId={trackingOrderId}
          onBackToHome={() => {
            setNavDirection('back');
            setTrackingOrderId(null);
            setActiveTab('home');
          }}
        />
      </PageTransitionView>
    );
  }

  if (activeSectionShell) {
    return (
      <PageTransitionView key={`section-${activeSectionShell.title}`} direction="forward">
        <ShellSectionScreen
          title={activeSectionShell.title}
          subtitle={activeSectionShell.subtitle}
          onBack={() => {
            setNavDirection('back');
            setActiveSectionShell(null);
          }}
        />
      </PageTransitionView>
    );
  }

  const handleNavigateToSection = (sectionKey: string) => {
    switch (sectionKey) {
      case 'grocery':
        setActiveSectionShell({
          title: 'Grocery & Daily Essentials',
          subtitle: 'Fresh atta, dal, spices, dairy, produce & cooking essentials.',
        });
        break;
      case 'stationery':
        setActiveSectionShell({
          title: 'Stationery & Office Supplies',
          subtitle: 'Notebooks, pens, registers, art supplies & school stationery.',
        });
        break;
      case 'tech':
        setActiveSectionShell({
          title: 'Tech & Electronics',
          subtitle: 'Fast chargers, cables, earbuds, batteries & mobile accessories.',
        });
        break;
      case 'sports':
        setActiveSectionShell({
          title: 'Sports & Fitness',
          subtitle: 'Footballs, shuttlecocks, gym accessories & fitness gear.',
        });
        break;
      case 'essentials':
        setActiveSectionShell({
          title: 'Daily Essentials',
          subtitle: 'Cleaning, hygiene, personal care & everyday home essentials.',
        });
        break;
      default:
        break;
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <HomeScreen
            onNavigateToCategory={(catId) => {
              setNavDirection('forward');
              setTabHistory((h) => [...h, activeTab]);
              setSelectedCategoryId(catId);
              setCategoryFromHome(true);
              setActiveTab('categories');
            }}
            onNavigateToSearch={() => {
              setNavDirection('forward');
              setSearchOpen(true);
            }}
            onNavigateToProfile={() => {
              setNavDirection('forward');
              setProfileOpen(true);
            }}
            onOpenAddressSelector={() => setAddressModalVisible(true)}
            onNavigateToTracking={(orderId) => {
              setNavDirection('forward');
              setTrackingOrderId(orderId);
            }}
            onNavigateToSection={(key) => {
              setNavDirection('forward');
              handleNavigateToSection(key);
            }}
            onSelectProduct={(prod) => {
              setNavDirection('forward');
              setSelectedProduct(prod);
            }}
            onScroll={handleScroll}
          />
        );
      case 'orders':
        return (
          <OrdersTabScreen
            onNavigateToTracking={(orderId) => {
              setNavDirection('forward');
              setTrackingOrderId(orderId);
            }}
            onExploreProducts={() => {
              setNavDirection('back');
              setActiveTab('home');
            }}
          />
        );
      case 'categories':
        return (
          <CategoriesTabScreen
            initialCategoryId={selectedCategoryId}
            onClearInitialCategory={() => {
              setSelectedCategoryId('');
              if (categoryFromHome) {
                setNavDirection('back');
                setCategoryFromHome(false);
                setTabHistory((h) => (h[h.length - 1] === 'home' ? h.slice(0, -1) : h));
                setActiveTab('home');
              }
            }}
            onSelectProduct={(prod) => {
              setNavDirection('forward');
              setSelectedProduct(prod);
            }}
          />
        );
      case 'cart':
        return (
          <CartScreen
            onBack={() => handleStepBack()}
            onOrderPlaced={(orderId) => {
              setNavDirection('forward');
              setTrackingOrderId(orderId);
            }}
            onOpenAddressSelector={() => setAddressModalVisible(true)}
          />
        );
      default:
        return null;
    }
  };

  // Hide bottom menu completely on Cart Page
  const showBottomNav = activeTab !== 'cart';

  return (
    <View style={styles.container}>
      <View style={styles.tabContent}>
        <PageTransitionView key={`tab-${activeTab}`} direction={navDirection}>
          {renderTabContent()}
        </PageTransitionView>
      </View>

      {showBottomNav && (
        <FloatingCartBar
          onPress={() => {
            setNavDirection('forward');
            setTabHistory((h) => [...h, activeTab]);
            setActiveTab('cart');
          }}
          bottomOffset={Math.max(insets.bottom, 12) + 78}
        />
      )}

      {showBottomNav && (
        <BottomNavBar
          currentTab={activeTab}
          translateY={dockAnim}
          onSelectTab={(tab) => {
            if (tab !== activeTab) {
              setNavDirection('fade');
              setTabHistory((h) => [...h, activeTab]);
            }
            setCategoryFromHome(false);
            if (tab !== 'categories' || activeTab !== 'categories') {
              setSelectedCategoryId('');
            }
            setActiveTab(tab);
            if (isDockHidden.current) {
              isDockHidden.current = false;
              Animated.timing(dockAnim, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
              }).start();
            }
          }}
        />
      )}

      <AddressSelectorModal
        visible={addressModalVisible}
        onClose={() => setAddressModalVisible(false)}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContextProvider>
        <CartProvider>
          <MainAppShell />
        </CartProvider>
      </AppContextProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  tabContent: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.brandGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
