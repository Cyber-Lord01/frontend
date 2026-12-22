import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect, Circle } from 'react-native-svg';

const FONT_MEDIUM = Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium';
const FONT_REGULAR = Platform.OS === 'ios' ? 'Inter' : 'Inter_400Regular';
const FONT_BUTTON = Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium';

const EMPTY_IMAGE = require('../../../assets/images/notifications/empty_notifications.png');

export interface UnifiedNotificationRow {
  id: string;
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  type?: string;
}

export interface UnifiedNotificationListProps {
  items: UnifiedNotificationRow[];
  onBack: () => void;
  onPressItem: (item: UnifiedNotificationRow) => void;
  onMarkAllRead?: () => void;
  emptySubtitle?: string;
  showPushPrompt?: boolean;
  onEnablePush?: () => void;
  footerSpacer?: React.ReactNode;
}

function ArrowLeftIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5M12 19l-7-7 7-7"
        stroke="#000814"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CategoryIcon({ title, type }: { title: string; type?: string }) {
  const key = `${type || ''} ${title || ''}`.toLowerCase();

  if (key.includes('cancel') || key.includes('declin') || key.includes('reject')) {
    return (
      <View style={[styles.iconBadge, { backgroundColor: '#FDECEC' }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9" stroke="#CC2929" strokeWidth="1.6" />
          <Path d="M15 9l-6 6M9 9l6 6" stroke="#CC2929" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      </View>
    );
  }

  if (key.includes('confirm') || key.includes('accept') || key.includes('complet') || key.includes('approv') || key.includes('paid')) {
    return (
      <View style={[styles.iconBadge, { backgroundColor: '#E8F7EE' }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9" stroke="#0C790C" strokeWidth="1.6" />
          <Path d="M8.5 12.2l2.3 2.3 4.7-4.8" stroke="#0C790C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    );
  }

  if (key.includes('book') || key.includes('appoint') || key.includes('remind') || key.includes('assign') || key.includes('resched')) {
    return (
      <View style={[styles.iconBadge, { backgroundColor: '#EEF2FA' }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="4" width="18" height="17" rx="3" stroke="#000814" strokeWidth="1.6" />
          <Path d="M8 2v4M16 2v4M3 10h18" stroke="#000814" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      </View>
    );
  }

  return (
    <View style={[styles.iconBadge, { backgroundColor: '#F4F5F8' }]}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"
          stroke="#000814"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

function formatRelativeTime(ts: number): string {
  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  const d = new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateGroup(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  if (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  ) {
    return 'Today';
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  ) {
    return 'Yesterday';
  }
  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export const UnifiedNotificationList: React.FC<UnifiedNotificationListProps> = ({
  items,
  onBack,
  onPressItem,
  onMarkAllRead,
  emptySubtitle = 'Booking confirmations and appointment updates will appear here.',
  showPushPrompt = false,
  onEnablePush,
  footerSpacer,
}) => {
  const insets = useSafeAreaInsets();
  const unreadCount = useMemo(() => items.filter((i) => !i.read).length, [items]);

  const groups = useMemo(() => {
    const map = new Map<string, UnifiedNotificationRow[]>();
    const sorted = [...items].sort((a, b) => b.timestamp - a.timestamp);
    sorted.forEach((item) => {
      const key = formatDateGroup(item.timestamp);
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    });
    return Array.from(map.entries()).map(([title, rows]) => ({
      title,
      unread: rows.filter((r) => !r.read).length,
      rows,
    }));
  }, [items]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Clean Page Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.75}
          onPress={onBack}
          accessibilityLabel="Go back"
        >
          <ArrowLeftIcon />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        {unreadCount > 0 && onMarkAllRead ? (
          <TouchableOpacity
            style={styles.markAllBtn}
            activeOpacity={0.75}
            onPress={onMarkAllRead}
          >
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerRightSpacer} />
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Image source={EMPTY_IMAGE} style={styles.emptyImage} resizeMode="contain" />
          <Text style={styles.emptyTitle}>No Notifications Yet</Text>
          <Text style={styles.emptySubtitle}>{emptySubtitle}</Text>
          {showPushPrompt && onEnablePush && (
            <TouchableOpacity style={styles.pushBtn} activeOpacity={0.85} onPress={onEnablePush}>
              <Text style={styles.pushBtnText}>Enable Push Notifications</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {groups.map((group) => (
            <View key={group.title} style={styles.groupBlock}>
              <View style={styles.groupHeader}>
                <Text style={styles.groupTitle}>{group.title}</Text>
                {group.unread > 0 && (
                  <View style={styles.groupBadge}>
                    <Text style={styles.groupBadgeText}>{group.unread}</Text>
                  </View>
                )}
              </View>

              <View style={styles.cardsStack}>
                {group.rows.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.8}
                    onPress={() => onPressItem(item)}
                    style={[
                      styles.card,
                      !item.read && styles.cardUnread,
                    ]}
                  >
                    <CategoryIcon title={item.title} type={item.type} />
                    <View style={styles.cardBody}>
                      <View style={styles.cardTopRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <View style={styles.timeRow}>
                          <Text style={styles.cardTime}>
                            {formatRelativeTime(item.timestamp)}
                          </Text>
                          {!item.read && <View style={styles.unreadDot} />}
                        </View>
                      </View>
                      {!!item.body && (
                        <Text style={styles.cardDesc} numberOfLines={2}>
                          {item.body}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {footerSpacer}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '600',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.1,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  headerRightSpacer: {
    width: 38,
  },
  markAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#F4F5F8',
  },
  markAllText: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 11.5,
    lineHeight: 15,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 20,
  },
  groupBlock: {
    gap: 10,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  groupTitle: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 12.5,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: 'rgba(96, 96, 102, 0.9)',
  },
  groupBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupBadgeText: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '600',
    fontSize: 10,
    color: '#FFFFFF',
  },
  cardsStack: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
  },
  cardUnread: {
    backgroundColor: '#F8FAFF',
    borderColor: 'rgba(192, 204, 235, 0.8)',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontFamily: FONT_MEDIUM,
    fontWeight: '600',
    fontSize: 13.5,
    lineHeight: 18,
    letterSpacing: -0.1,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  cardTime: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(96, 96, 102, 0.85)',
  },
  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1A82FF',
  },
  cardDesc: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 12.5,
    lineHeight: 17,
    letterSpacing: 0,
    color: 'rgba(96, 96, 102, 0.92)',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyImage: {
    width: 140,
    height: 140,
    marginBottom: 8,
  },
  emptyTitle: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  emptySubtitle: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: 'rgba(96, 96, 102, 0.96)',
  },
  pushBtn: {
    marginTop: 12,
    height: 48,
    paddingHorizontal: 28,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushBtnText: {
    fontFamily: FONT_BUTTON,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: '#FFFFFF',
  },
});
