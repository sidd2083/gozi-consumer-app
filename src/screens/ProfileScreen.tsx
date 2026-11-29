import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  TextInput,
  Alert,
  Modal,
  Linking,
} from 'react-native';
import {
  ArrowLeft,
  User as UserIcon,
  Phone,
  MapPin,
  Clock,
  RotateCcw,
  LogOut,
  ChevronRight,
  Info,
  HelpCircle,
  Headphones,
  Edit3,
  X,
  MessageCircle,
  Mail,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import { colors } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { useCart } from '../context/CartContext';
import { subscribeUserOrders } from '../services/dataService';
import { Order } from '../types';
import { NepalFlagIcon } from '../components/NepalFlagIcon';

interface ProfileScreenProps {
  onBack: () => void;
  onNavigateToTracking: (orderId: string) => void;
  onNavigateToAddresses: () => void;
  onOpenLogin?: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  onBack,
  onNavigateToTracking,
  onNavigateToAddresses,
  onOpenLogin,
}) => {
  const { user, activeAddress, logout, updateUserProfile } = useApp();
  const { addToCart } = useCart();
  const [orders, setOrders] = useState<Order[]>([]);

  // Modals state
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [aboutUsVisible, setAboutUsVisible] = useState(false);
  const [contactUsVisible, setContactUsVisible] = useState(false);
  const [faqVisible, setFaqVisible] = useState(false);

  // Edit Profile Form State
  const [formName, setFormName] = useState(user?.name || '');
  const [formPhone, setFormPhone] = useState(user?.phone || '');
  const [formAddress, setFormAddress] = useState(
    activeAddress?.fullAddress || user?.addresses[0]?.fullAddress || ''
  );

  // FAQ Accordion State
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  useEffect(() => {
    if (user?.uid) {
      const unsub = subscribeUserOrders(user.uid, (list) => {
        setOrders(list);
      });
      return () => unsub();
    }
  }, [user?.uid]);

  const handleOpenEditProfile = () => {
    setFormName(user?.name || '');
    setFormPhone(user?.phone || '');
    setFormAddress(
      activeAddress?.fullAddress || user?.addresses[0]?.fullAddress || ''
    );
    setEditProfileVisible(true);
  };

  const handleSaveProfile = () => {
    if (!formName.trim()) {
      Alert.alert('Required', 'Please enter your name.');
      return;
    }
    updateUserProfile({
      name: formName.trim(),
      phone: formPhone.trim(),
      addressText: formAddress.trim(),
    });
    setEditProfileVisible(false);
    Alert.alert('Profile Updated', 'Your profile details have been saved.');
  };

  const handleReorder = (order: Order) => {
    order.items.forEach((item) => {
      addToCart({
        id: item.productId,
        name: item.name,
        description: '',
        categoryId: 'cat-rice-grains',
        department: 'Grocery & Kitchen',
        unit: item.unit,
        mrp: item.price,
        sellingPrice: item.price,
        discountPercent: 0,
        images: [item.imageUrl],
        inStock: true,
        isHidden: false,
        isTrending: true,
        storeId: 'store-central',
        createdAt: '',
        updatedAt: '',
      });
    });
    Alert.alert('Items Added', `${order.items.length} items added to your cart.`);
  };

  const handleOpenWhatsApp = () => {
    const url = 'https://wa.me/9779800000000?text=Hello%20Gozi%20Support,%20I%20need%20help%20with%20my%20order';
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'WhatsApp could not be opened on your device.');
    });
  };

  const handleCallSupport = () => {
    Linking.openURL('tel:+9779800000000').catch(() => {
      Alert.alert('Error', 'Calling could not be initiated.');
    });
  };

  const handleEmailSupport = () => {
    Linking.openURL('mailto:support@gozi.com.np?subject=Customer%20Support%20Inquiry').catch(() => {
      Alert.alert('Error', 'Email app could not be opened.');
    });
  };

  const FAQS = [
    {
      q: 'How fast is Gozi delivery?',
      a: 'We deliver in 8 to 12 minutes! Our orders dispatch instantly from the central Gozi dark store located in Hetauda to ensure maximum freshness and speed.',
    },
    {
      q: 'Which areas in Hetauda are covered?',
      a: 'We currently deliver across Hetauda Sub-Metropolitan City, including Hetauda Bazaar, Sanopokhara, Huprachaur, Chauki Tol, Kamane, Thanabharyang, and surrounding wards.',
    },
    {
      q: 'What payment methods do you accept?',
      a: 'We accept Cash on Delivery (COD) as well as eSewa and Fonepay QR code scanning directly at your doorstep when the delivery partner arrives.',
    },
    {
      q: 'How do returns and refunds work?',
      a: 'You can inspect all items upon arrival. If any product is damaged, defective, or incorrect, our delivery partner will issue an instant doorstep return or our support team will refund you within minutes.',
    },
    {
      q: 'Is there a minimum order amount?',
      a: 'There is no minimum order requirement! You can order anything from a single snack or bottle of milk to a full weekly grocery haul.',
    },
  ];

  if (!user) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <ArrowLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Profile</Text>
        </View>

        <View style={styles.emptyCenter}>
          <Text style={styles.emptyTitle}>Sign in to view your profile</Text>
          <Text style={styles.emptySub}>
            Track past 10-minute orders, saved addresses, and faster checkout.
          </Text>
          <TouchableOpacity activeOpacity={0.85} style={styles.loginBtn} onPress={onOpenLogin}>
            <Text style={styles.loginBtnText}>Sign In / Register</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const currentAddressText =
    activeAddress?.fullAddress || user.addresses[0]?.fullAddress || 'No address saved yet';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity activeOpacity={0.7} onPress={onBack} style={styles.backButton}>
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Account</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* User Card with Edit Profile */}
        <View style={styles.card}>
          <View style={styles.userRow}>
            <View style={styles.avatarBox}>
              <UserIcon size={26} color={colors.primary} />
            </View>

            <View style={styles.userMeta}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userPhone}>{user.phone}</Text>
              <View style={styles.addressPill}>
                <MapPin size={12} color="#64748B" />
                <Text numberOfLines={1} style={styles.addressPillText}>
                  {currentAddressText}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.editProfileBtn}
              onPress={handleOpenEditProfile}
            >
              <Edit3 size={15} color={colors.primary} />
              <Text style={styles.editProfileBtnText}>Edit</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Navigation Cards */}
        <View style={styles.menuGroup}>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.menuItem}
            onPress={onNavigateToAddresses}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconCircle, { backgroundColor: '#E6F4EA' }]}>
                <MapPin size={18} color={colors.primary} />
              </View>
              <View style={styles.menuMeta}>
                <Text style={styles.menuTitle}>Saved Addresses</Text>
                <Text style={styles.menuSub}>
                  {user.addresses.length} doorstep {user.addresses.length === 1 ? 'address' : 'addresses'} saved
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Order History Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Order History</Text>
        </View>

        {orders.length === 0 ? (
          <View style={styles.noOrdersCard}>
            <Clock size={24} color={colors.textMuted} />
            <Text style={styles.noOrdersTitle}>No orders yet</Text>
            <Text style={styles.noOrdersSub}>
              Place your first order and receive it in 10 minutes!
            </Text>
          </View>
        ) : (
          orders.map((ord) => (
            <View key={ord.id} style={styles.orderCard}>
              <View style={styles.orderCardHeader}>
                <View>
                  <Text style={styles.orderCardNumber}>#{ord.orderNumber}</Text>
                  <Text style={styles.orderCardDate}>
                    {new Date(ord.createdAt).toLocaleDateString()} • {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    ord.status === 'delivered' ? styles.statusDelivered : styles.statusActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      ord.status === 'delivered' ? styles.statusDeliveredText : styles.statusActiveText,
                    ]}
                  >
                    {ord.status.toUpperCase()}
                  </Text>
                </View>
              </View>

              {/* Items Summary */}
              <View style={styles.orderItemsList}>
                {ord.items.map((it, i) => (
                  <Text key={i} numberOfLines={1} style={styles.orderItemSummary}>
                    {it.qty}x {it.name}
                  </Text>
                ))}
              </View>

              <View style={styles.divider} />

              {/* Card Footer: Total & Actions */}
              <View style={styles.orderCardFooter}>
                <View>
                  <Text style={styles.billLabel}>Total Bill</Text>
                  <Text style={styles.billAmount}>Rs. {ord.bill.grandTotal}</Text>
                </View>

                <View style={styles.orderActionRow}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles.trackBtn}
                    onPress={() => onNavigateToTracking(ord.id)}
                  >
                    <Text style={styles.trackBtnText}>Track</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles.reorderBtn}
                    onPress={() => handleReorder(ord)}
                  >
                    <RotateCcw size={14} color="#FFFFFF" />
                    <Text style={styles.reorderBtnText}>Reorder</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))
        )}

        {/* Support & Information Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Help & Support</Text>
        </View>

        <View style={styles.menuGroup}>
          {/* Contact Us */}
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.menuItem}
            onPress={() => setContactUsVisible(true)}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconCircle, { backgroundColor: '#EFF6FF' }]}>
                <Headphones size={18} color="#2563EB" />
              </View>
              <View style={styles.menuMeta}>
                <Text style={styles.menuTitle}>Contact Us & Help Desk</Text>
                <Text style={styles.menuSub}>WhatsApp, call, or email customer support</Text>
              </View>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* FAQs */}
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.menuItem}
            onPress={() => setFaqVisible(true)}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconCircle, { backgroundColor: '#FEF3C7' }]}>
                <HelpCircle size={18} color="#D97706" />
              </View>
              <View style={styles.menuMeta}>
                <Text style={styles.menuTitle}>Frequently Asked Questions (FAQ)</Text>
                <Text style={styles.menuSub}>Delivery times, payment modes, coverage</Text>
              </View>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* About Us */}
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.menuItem}
            onPress={() => setAboutUsVisible(true)}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconCircle, { backgroundColor: '#F3E8FF' }]}>
                <Info size={18} color="#9333EA" />
              </View>
              <View style={styles.menuMeta}>
                <Text style={styles.menuTitle}>About Gozi</Text>
                <Text style={styles.menuSub}>Our story, 10-minute promise, version 1.0.0</Text>
              </View>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity activeOpacity={0.8} style={styles.logoutBtn} onPress={logout}>
          <LogOut size={16} color="#EF4444" />
          <Text style={styles.logoutBtnText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={styles.versionFooter}>Gozi App • Version 1.0.0 (Hetauda, Nepal)</Text>
      </ScrollView>

      {/* ================= MODAL 1: EDIT PROFILE ================= */}
      <Modal visible={editProfileVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setEditProfileVisible(false)}>
                <X size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Name Field */}
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                value={formName}
                onChangeText={setFormName}
                placeholder="Enter your name"
                style={styles.modalInput}
              />

              {/* Phone Field */}
              <Text style={styles.inputLabel}>Mobile Phone Number</Text>
              <View style={styles.phoneInputRow}>
                <View style={styles.flagBox}>
                  <NepalFlagIcon width={18} height={22} />
                  <Text style={styles.flagPrefix}>+977</Text>
                </View>
                <TextInput
                  value={formPhone.replace('+977 ', '').replace('+977', '')}
                  onChangeText={(val) => setFormPhone(`+977 ${val.replace(/[^0-9]/g, '')}`)}
                  keyboardType="phone-pad"
                  placeholder="98XXXXXXXX"
                  style={styles.phoneModalInput}
                />
              </View>

              {/* Location / Address Field */}
              <Text style={styles.inputLabel}>Delivery Address / Location</Text>
              <TextInput
                value={formAddress}
                onChangeText={setFormAddress}
                placeholder="Doorstep address in Hetauda (e.g. Main Road, Ward 4)"
                multiline
                numberOfLines={2}
                style={[styles.modalInput, { height: 70, textAlignVertical: 'top' }]}
              />

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.saveProfileBtn}
                onPress={handleSaveProfile}
              >
                <Text style={styles.saveProfileBtnText}>Save Changes</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 2: ABOUT US ================= */}
      <Modal visible={aboutUsVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>About Gozi</Text>
              <TouchableOpacity onPress={() => setAboutUsVisible(false)}>
                <X size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.aboutHero}>
                <View style={styles.aboutLogoCircle}>
                  <Text style={{ fontSize: 24, fontWeight: '900', color: colors.primary }}>G</Text>
                </View>
                <Text style={styles.aboutHeroTitle}>Gozi Hyperlocal Quick-Commerce</Text>
                <Text style={styles.aboutHeroSubtitle}>
                  Delivering daily essentials, fresh produce, and kitchen favorites to Hetauda doorsteps in 10 minutes.
                </Text>
              </View>

              <View style={styles.aboutCard}>
                <Text style={styles.aboutSectionHeader}>Our Mission</Text>
                <Text style={styles.aboutText}>
                  Gozi was built to transform daily shopping in Hetauda. By combining localized micro-fulfillment dark stores with a swift local delivery fleet, we eliminate long market lines and give our community time back for what matters.
                </Text>

                <Text style={[styles.aboutSectionHeader, { marginTop: 14 }]}>10-Minute Dark Store Network</Text>
                <Text style={styles.aboutText}>
                  Every order is packed within 2 minutes by our in-store pickers and handed over to dedicated riders using optimized routing across Hetauda bazaar and surrounding wards.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeModalBtn}
                onPress={() => setAboutUsVisible(false)}
              >
                <Text style={styles.closeModalBtnText}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 3: CONTACT US ================= */}
      <Modal visible={contactUsVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Contact & Support</Text>
              <TouchableOpacity onPress={() => setContactUsVisible(false)}>
                <X size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.contactSubtitle}>
                Have a question or need assistance with your order? Reach our Hetauda operations team instantly:
              </Text>

              {/* WhatsApp Option */}
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.contactChannel, { borderColor: '#25D366' }]}
                onPress={handleOpenWhatsApp}
              >
                <View style={[styles.channelIcon, { backgroundColor: '#DCFCE7' }]}>
                  <MessageCircle size={22} color="#16A34A" />
                </View>
                <View style={styles.channelMeta}>
                  <Text style={styles.channelTitle}>Chat on WhatsApp</Text>
                  <Text style={styles.channelSub}>Instant replies • 7 AM – 11 PM</Text>
                </View>
              </TouchableOpacity>

              {/* Phone Call Option */}
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.contactChannel, { borderColor: '#3B82F6' }]}
                onPress={handleCallSupport}
              >
                <View style={[styles.channelIcon, { backgroundColor: '#DBEAFE' }]}>
                  <Phone size={22} color="#2563EB" />
                </View>
                <View style={styles.channelMeta}>
                  <Text style={styles.channelTitle}>Direct Phone Call</Text>
                  <Text style={styles.channelSub}>+977 9800000000</Text>
                </View>
              </TouchableOpacity>

              {/* Email Option */}
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.contactChannel, { borderColor: '#8B5CF6' }]}
                onPress={handleEmailSupport}
              >
                <View style={[styles.channelIcon, { backgroundColor: '#EDE9FE' }]}>
                  <Mail size={22} color="#7C3AED" />
                </View>
                <View style={styles.channelMeta}>
                  <Text style={styles.channelTitle}>Email Support</Text>
                  <Text style={styles.channelSub}>support@gozi.com.np</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.addressBox}>
                <MapPin size={18} color="#64748B" />
                <Text style={styles.addressBoxText}>
                  Gozi Central Dark Store, Main Road, Hetauda-4, Makwanpur, Bagmati Province, Nepal
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeModalBtn}
                onPress={() => setContactUsVisible(false)}
              >
                <Text style={styles.closeModalBtnText}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 4: FAQS ================= */}
      <Modal visible={faqVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Frequently Asked Questions</Text>
              <TouchableOpacity onPress={() => setFaqVisible(false)}>
                <X size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {FAQS.map((faq, index) => {
                const isExpanded = expandedFaq === index;
                return (
                  <View key={index} style={styles.faqItem}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={styles.faqQuestionRow}
                      onPress={() => setExpandedFaq(isExpanded ? null : index)}
                    >
                      <Text style={styles.faqQuestionText}>{faq.q}</Text>
                      {isExpanded ? (
                        <ChevronUp size={18} color={colors.primary} />
                      ) : (
                        <ChevronDown size={18} color="#64748B" />
                      )}
                    </TouchableOpacity>
                    {isExpanded && <Text style={styles.faqAnswerText}>{faq.a}</Text>}
                  </View>
                );
              })}

              <TouchableOpacity
                style={styles.closeModalBtn}
                onPress={() => setFaqVisible(false)}
              >
                <Text style={styles.closeModalBtnText}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 54,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginLeft: 12,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userMeta: {
    flex: 1,
    marginLeft: 14,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  userPhone: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  addressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  addressPillText: {
    fontSize: 11.5,
    color: '#64748B',
    flex: 1,
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F4EA',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  editProfileBtnText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 18,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuMeta: {
    marginLeft: 12,
    flex: 1,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  menuSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 1,
  },
  sectionHeaderRow: {
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderCardNumber: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  orderCardDate: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusDelivered: {
    backgroundColor: '#DCFCE7',
  },
  statusActive: {
    backgroundColor: '#FEF3C7',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statusDeliveredText: {
    color: '#16A34A',
  },
  statusActiveText: {
    color: '#D97706',
  },
  orderItemsList: {
    marginTop: 8,
    gap: 3,
  },
  orderItemSummary: {
    fontSize: 12,
    color: '#475569',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 10,
  },
  orderCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billLabel: {
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  billAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  orderActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  trackBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  trackBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  reorderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.primary,
    gap: 4,
  },
  reorderBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  noOrdersCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  noOrdersTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 8,
  },
  noOrdersSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    gap: 6,
    marginTop: 10,
  },
  logoutBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },
  versionFooter: {
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 16,
  },
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  loginBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  /* Modals */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    marginTop: 10,
    textTransform: 'uppercase',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flagBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  flagPrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  phoneModalInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
  },
  saveProfileBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  saveProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  aboutHero: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  aboutLogoCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E6F4EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  aboutHeroTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  aboutHeroSubtitle: {
    fontSize: 12.5,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
    paddingHorizontal: 16,
  },
  aboutCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    marginVertical: 12,
  },
  aboutSectionHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  aboutText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  closeModalBtn: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 6,
  },
  closeModalBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  contactSubtitle: {
    fontSize: 12.5,
    color: colors.textSecondary,
    marginBottom: 14,
    lineHeight: 18,
  },
  contactChannel: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  channelIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelMeta: {
    marginLeft: 12,
    flex: 1,
  },
  channelTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  channelSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 10,
    marginTop: 6,
    gap: 8,
  },
  addressBoxText: {
    fontSize: 11.5,
    color: '#64748B',
    flex: 1,
    lineHeight: 16,
  },
  faqItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 12,
  },
  faqQuestionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
    paddingRight: 8,
  },
  faqAnswerText: {
    fontSize: 12,
    color: '#475569',
    marginTop: 8,
    lineHeight: 18,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
  },
});
