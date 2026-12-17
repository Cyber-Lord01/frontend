import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter, useSingleFlight } from '../../utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  BackHandler,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { NativeDockSpacer } from '../../components/NativeDockSpacer';
import { ProviderPhotoUploadSheet } from '../../components/ProviderPhotoUploadSheet';
import { useMessagesStore } from '../../context/MessagesContext';
import { useProviderMessagesStore } from '../../store/providerMessagesStore';
import { previewStore } from '../../utils/previewStore';
import { triggerLightHaptic } from '../../utils/haptics';
import { UploadProgressBar } from '../../components/ui/MotionPrimitives';

// ── 1:1 Vector Icons ──────────────────────────────────────────────────────────

function ArrowLeft02Icon({ size = 24, color = '#141B34' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9.57 5.93L3.5 12l6.07 6.07M20.5 12H3.67"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function Image03Icon({ size = 24, color = '#141B34' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2" y="3" width="20" height="18" rx="4" stroke={color} strokeWidth="1.5" />
      <Circle cx="8" cy="8.5" r="1.5" stroke={color} strokeWidth="1.5" />
      <Path
        d="M2.5 16l5.5-5.5a1.4 1.4 0 012 0l7.5 7.5"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <Path
        d="M14.5 15l1.5-1.5a1.4 1.4 0 012 0l3.5 3.5"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function SentIcon({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M18.333 1.667L9.167 10.833M18.333 1.667L12.5 18.333l-3.333-7.5-7.5-3.333 16.666-5.833z"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function StarGoldIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1 1 5.79L10 14.77l-5.21 2.74 1-5.79-4.21-4.1 5.82-.85L10 1.5z"
        fill="rgba(245, 149, 15, 0.96)"
      />
    </Svg>
  );
}

function ClockIcon({ size = 16, color = 'rgba(96, 96, 102, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12 6v6l4 2"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const TREND_SUPPORT_LOGO = require('../../../../assets/images/trend-beauty-logo.jpg');

export function ProviderInChatScreen() {
  const insets = useSafeAreaInsets();
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams<{
    id?: string;
    name?: string;
    role?: string;
    recipientName?: string;
    prefilledMessage?: string;
    initialMessage?: string;
    fromNewChat?: string;
  }>();

  const { getConversation, fetchMessages, sendMessage, markAsRead } = useProviderMessagesStore();
  const { updateLastMessage, markConversationRead } = useMessagesStore();
  const targetName = params.name || params.recipientName;
  const targetId = params.id || targetName || '1';
  const conversation = getConversation(targetId, {
    name: targetName,
    role: params.role,
  });
  const clientName = targetName || conversation.name;
  const firstName = clientName.split(' ')[0] || conversation.firstName;
  const avatarSource = conversation.avatar;
  const messages = conversation.messages;
  const [isInitialLoading, setIsInitialLoading] = useState(messages.length === 0);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const handleBack = useCallback(() => {
    Keyboard.dismiss();
    if (params.fromNewChat === 'true') {
      safeRouter.replace('/messages' as any);
    } else if (safeRouter.canGoBack?.()) {
      safeRouter.back();
    } else {
      safeRouter.replace('/messages' as any);
    }
  }, [safeRouter, params.fromNewChat]);

  const isSupportChat =
    conversation.id === 'trend_support' ||
    params.role === 'support' ||
    clientName.toLowerCase() === 'trend support';

  const safeAvatarSource = useMemo(() => {
    if (isSupportChat) return TREND_SUPPORT_LOGO;
    if (!avatarSource) return null;
    if (typeof avatarSource === 'string') return { uri: avatarSource };
    return avatarSource;
  }, [avatarSource, isSupportChat]);

  useEffect(() => {
    markAsRead(conversation.id);
    markConversationRead(conversation.id);
    let active = true;
    fetchMessages(conversation.id, { name: targetName, role: params.role })
      .finally(() => {
        if (active) setIsInitialLoading(false);
      });
    const poll = setInterval(() => {
      fetchMessages(conversation.id, { name: targetName, role: params.role }).catch(() => {});
    }, 3500);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [conversation.id, targetName, params.role, fetchMessages, markAsRead, markConversationRead]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages.length]);

  const [inputText, setInputText] = useState(params.prefilledMessage || params.initialMessage || '');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  // Hardware Back Button:
  // - Closes photo sheet if open.
  // - Otherwise, navigates back cleanly to conversation list.
  useEffect(() => {
    const onBackPress = () => {
      if (photoSheetVisible) {
        setPhotoSheetVisible(false);
        return true;
      }
      safeRouter.back();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [photoSheetVisible, safeRouter]);

  const handleOpenPhotoSheet = () => {
    Keyboard.dismiss();
    if (Platform.OS === 'web') {
      handleChoosePhotos();
      return;
    }
    setPhotoSheetVisible(true);
  };

  const handleSendImage = async (imageSource: any) => {
    triggerLightHaptic();
    const caption = inputText.trim();
    if (caption) setInputText('');
    setIsUploadingPhoto(true);
    try {
      await Promise.resolve(sendMessage(conversation.id, caption, 'image', imageSource));
      updateLastMessage(conversation.id, caption || 'Photo');
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 120);
    } finally {
      setTimeout(() => setIsUploadingPhoto(false), 350);
    }
  };

  const handleOpenCamera = async () => {
    setPhotoSheetVisible(false);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Denied', 'Camera permission is required to take photos.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        handleSendImage({ uri: result.assets[0].uri });
      }
    } catch (e) {
      // Handled gracefully
    }
  };

  const handleChoosePhotos = async () => {
    setPhotoSheetVisible(false);
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert('Permission Denied', 'Photo library permission is required to choose photos.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: Platform.OS !== 'web',
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        handleSendImage({ uri: result.assets[0].uri });
      }
    } catch (e) {
      // Handled gracefully
    }
  };

  useEffect(() => {
    if (params.prefilledMessage) {
      setInputText(params.prefilledMessage);
    }
  }, [params.prefilledMessage]);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        setIsKeyboardVisible(true);
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 120);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
        setIsKeyboardVisible(false);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleSend = useSingleFlight(() => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    sendMessage(conversation.id, trimmed);
    updateLastMessage(conversation.id, trimmed);
    setInputText('');
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  });

  const handlePromptClick = useSingleFlight((text: string) => {
    const cleanText = text.replace(/[“”"]/g, '');
    sendMessage(conversation.id, cleanText);
    updateLastMessage(conversation.id, cleanText);
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  });


  const handleOpenPreview = (imageSource: any, title = 'Clove Pattern') => {
    previewStore.setPreviewImages([imageSource], title, undefined, 0);
    safeRouter.push({
      pathname: '/gallery-preview' as any,
      params: { index: 0, initialIndex: 0, title },
    });
  };

  const hasInput = inputText.trim().length > 0;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* ── Top Header (height: 60px, border-bottom: 1px, 1:1 Figma) ── */}
      <View style={[styles.headerContainer, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          {/* Back button (44x44px) */}
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={handleBack}
            accessibilityLabel="Back to messages"
          >
            <ArrowLeft02Icon size={24} color="#141B34" />
          </TouchableOpacity>

          {/* Profile and Name (Display Only) */}
          <View style={styles.profileRow}>
            {/* Ellipse 194 (40x40px avatar) */}
            {safeAvatarSource ? (
              <Image
                source={safeAvatarSource}
                style={styles.avatarImage}
                resizeMode="cover"
              />
            ) : (
              <View style={[styles.avatarImage, { backgroundColor: '#000814', alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>
                  {(conversation.name || 'C').trim().charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            {/* Name & Role/Status Text Block */}
            <View style={styles.profileTextCol}>
              <Text style={styles.profileNameText} numberOfLines={1}>
                {clientName}
              </Text>
              <View style={styles.onlineStatusRow}>
                <View style={styles.onlineDot} />
                <Text style={styles.profileRoleText}>Online</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 60 : 0}
      >

        {/* ── Chat Body / Scroll Area ── */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.chatArea}
          contentContainerStyle={[
            styles.chatContent,
            messages.length === 0 && styles.chatContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
        >
          {messages.length === 0 && !isInitialLoading ? (
            /* ── 1:1 Figma Empty Message In-Chat State ── */
            <View style={styles.emptyStateContainer}>
              <View style={styles.illustrationFrame}>
                <Image
                  source={require('../../../assets/images/messages/empty_chat_bubbles.png')}
                  style={styles.illustrationImage}
                  resizeMode="contain"
                />
                <Text style={styles.emptyTitleText}>Message {firstName}</Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => handlePromptClick(`“Hi ${firstName}, Good Morning?”`)}
                style={styles.promptButton}
              >
                <Text style={styles.promptText}>
                  “Hi {firstName}, Good Morning?”
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* ── Active Conversation Messages List ── */
            <View style={styles.messagesList}>
              {messages.map((item) => {
                const isOutgoing = item.sender === 'provider'; // Provider is user of this partner app -> Right side!

                // Image message
                if (item.type === 'image' && item.image) {
                  const imageSrc =
                    typeof item.image === 'string'
                      ? { uri: item.image }
                      : item.image?.uri
                      ? item.image
                      : typeof item.image === 'object'
                      ? item.image
                      : { uri: String(item.image) };
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.messageBubbleWrapper,
                        isOutgoing ? styles.bubbleWrapperRight : styles.bubbleWrapperLeft,
                      ]}
                    >
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => handleOpenPreview(imageSrc, 'Photo Reference')}
                        style={styles.photoMessageWrapper}
                      >
                        <Image
                          source={imageSrc}
                          style={styles.photoMessage}
                          resizeMode="cover"
                        />
                        {!!item.text && (
                          <View
                            style={[
                              styles.messageBubble,
                              isOutgoing ? styles.bubbleRight : styles.bubbleLeft,
                              { marginTop: 6 },
                            ]}
                          >
                            <Text
                              style={[
                                styles.messageText,
                                isOutgoing ? styles.messageTextRight : styles.messageTextLeft,
                              ]}
                            >
                              {item.text}
                            </Text>
                          </View>
                        )}
                        <Text style={styles.photoTimeText}>
                          {item.pending ? 'Sending...' : item.time}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                }

                // Service Card message
                if (item.type === 'serviceCard' && item.serviceCard) {
                  const card = item.serviceCard;
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.messageBubbleWrapper,
                        isOutgoing ? styles.bubbleWrapperRight : styles.bubbleWrapperLeft,
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.serviceLinkCard}
                        activeOpacity={0.9}
                        onPress={() => handleOpenPreview(card.image, card.title)}
                      >
                        <Image
                          source={card.image}
                          style={styles.serviceCardImage}
                          resizeMode="cover"
                        />
                        <View style={styles.serviceDetailsContainer}>
                          <Text style={styles.serviceTitleText}>{card.title}</Text>

                          <View style={styles.serviceMetaRow}>
                            <View style={styles.serviceDurationPill}>
                              <ClockIcon size={14} />
                              <Text style={styles.serviceMetaText}>{card.duration}</Text>
                            </View>

                            <View style={styles.serviceRatingPill}>
                              <StarGoldIcon size={14} />
                              <Text style={styles.serviceMetaText}>{card.rating}</Text>
                              {card.reviewsCount && (
                                <Text style={styles.serviceReviewsCountText}>
                                  {card.reviewsCount}
                                </Text>
                              )}
                            </View>
                          </View>

                          <Text style={styles.servicePriceMain}>{card.price}</Text>
                        </View>
                      </TouchableOpacity>
                      <Text style={styles.messageTimeLeft}>{item.time}</Text>
                    </View>
                  );
                }

                // Normal Text message
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.messageBubbleWrapper,
                      isOutgoing ? styles.bubbleWrapperRight : styles.bubbleWrapperLeft,
                    ]}
                  >
                    <View
                      style={[
                        styles.messageBubble,
                        isOutgoing ? styles.bubbleRight : styles.bubbleLeft,
                      ]}
                    >
                      <Text
                        style={[
                          styles.messageText,
                          isOutgoing ? styles.messageTextRight : styles.messageTextLeft,
                        ]}
                      >
                        {item.text}
                      </Text>
                      <Text
                        style={[
                          styles.messageTimeText,
                          isOutgoing ? styles.messageTimeRight : styles.messageTimeLeft,
                        ]}
                      >
                        {item.time}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>

        <UploadProgressBar
          visible={isUploadingPhoto}
          label="Uploading photo..."
          style={{ marginHorizontal: 16, marginBottom: 6 }}
        />

        {/* ── Bottom Message Input Bar (height: 64px, 1:1 Figma) ── */}
        <View
          style={[
            styles.inputBarContainer,
            {
              paddingBottom: isKeyboardVisible ? 8 : Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.inputInnerRow}>
            {/* Image and Text Input Field (width: 306px, gap: 16px) */}
            <View style={styles.imageAndInputRow}>
              {/* Add Image Button (40x40px, image-03 icon 24x24) */}
              <TouchableOpacity
                style={styles.addImageButton}
                activeOpacity={0.7}
                accessibilityLabel="Attach photo"
                onPress={handleOpenPhotoSheet}
              >
                <Image03Icon size={24} color="#141B34" />
              </TouchableOpacity>

              {/* Text Input Field (height: 40px, radius: 24px, bg: rgba(235, 235, 245, 0.96)) */}
              <View style={styles.textInputWrapper}>
                <TextInput
                  style={styles.textInput}
                  value={inputText}
                  onChangeText={setInputText}
                  placeholder="Type a message..."
                  placeholderTextColor="rgba(96, 96, 102, 0.6)"
                  returnKeyType="send"
                  onSubmitEditing={handleSend}
                />
              </View>
            </View>

            {/* Send Message Button (36x36px, radius 32px, bg: #1A82FF, sent 20x20) */}
            <TouchableOpacity
              style={[
                styles.sendButton,
                { opacity: hasInput ? 1 : 0 },
              ]}
              disabled={!hasInput}
              activeOpacity={0.8}
              onPress={handleSend}
              accessibilityLabel="Send message"
            >
              <SentIcon size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* ── Android Native System Navigation Bar Barrier (visible when keyboard is hidden) ── */}
      {!isKeyboardVisible && <NativeDockSpacer backgroundColor="#FFFFFF" />}

      {/* ── Photo Upload Action Sheet ── */}
      <ProviderPhotoUploadSheet
        visible={photoSheetVisible}
        title="Send Photo"
        onClose={() => setPhotoSheetVisible(false)}
        onOpenCamera={handleOpenCamera}
        onChoosePhotos={handleChoosePhotos}
        onSelectFile={handleChoosePhotos}
      />
    </View>
  );
}

export default ProviderInChatScreen;

// ── 1:1 Stylesheet (Strict Line-by-Line Figma Conversion) ──────────────────────

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  /* ── Header ── */
  headerContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
  },
  headerRow: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileRow: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  profileTextCol: {
    flex: 1,
    height: 44,
    justifyContent: 'center',
    gap: 4,
  },
  profileNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.3,
    color: '#000000',
    includeFontPadding: false,
  },
  onlineStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0C790C',
  },
  profileRoleText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },

  /* ── Chat Area ── */
  chatArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  chatContent: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  chatContentEmpty: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: 164,
  },

  /* ── Empty State ── */
  emptyStateContainer: {
    alignItems: 'center',
    width: 358,
  },
  illustrationFrame: {
    width: 158,
    height: 182,
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  illustrationImage: {
    width: 150,
    height: 150,
  },
  emptyTitleText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: '#000000',
    textAlign: 'center',
    includeFontPadding: false,
  },
  promptButton: {
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  promptText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(26, 130, 255, 0.9)',
    textAlign: 'center',
    includeFontPadding: false,
  },

  /* ── Active Messages List ── */
  messagesList: {
    gap: 16,
  },
  messageBubbleWrapper: {
    flexDirection: 'column',
    marginBottom: 4,
  },
  bubbleWrapperRight: {
    alignItems: 'flex-end',
  },
  bubbleWrapperLeft: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '82%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  bubbleRight: {
    backgroundColor: 'rgba(26, 130, 255, 0.9)',
    borderBottomRightRadius: 4,
  },
  bubbleLeft: {
    backgroundColor: 'rgba(240, 240, 245, 0.96)',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: 0.2,
  },
  messageTextRight: {
    color: '#FFFFFF',
  },
  messageTextLeft: {
    color: '#000000',
  },
  messageTimeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 11,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  messageTimeRight: {
    color: 'rgba(255, 255, 255, 0.75)',
  },
  messageTimeLeft: {
    color: 'rgba(96, 96, 102, 0.75)',
    fontSize: 11,
    marginTop: 4,
  },

  /* ── Photo Message ── */
  photoMessageWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
    maxWidth: 240,
  },
  photoMessage: {
    width: 240,
    height: 180,
    borderRadius: 16,
  },
  photoTimeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 11,
    color: 'rgba(96, 96, 102, 0.75)',
    marginTop: 4,
    alignSelf: 'flex-end',
  },

  /* ── Service Link Card (Figma Screen 7) ── */
  serviceLinkCard: {
    width: 240,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  serviceCardImage: {
    width: '100%',
    height: 140,
  },
  serviceDetailsContainer: {
    padding: 12,
    gap: 6,
  },
  serviceTitleText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 15,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  serviceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  serviceDurationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  serviceRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  serviceMetaText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 12,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  serviceReviewsCountText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 12,
    color: 'rgba(96, 96, 102, 0.75)',
  },
  servicePriceMain: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    color: 'rgba(0, 8, 20, 0.96)',
    marginTop: 4,
  },

  /* ── Bottom Input Bar ── */
  inputBarContainer: {
    minHeight: 64,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(235, 235, 245, 0.6)',
  },
  inputInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    height: 40,
  },
  imageAndInputRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    height: 40,
  },
  addImageButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  textInputWrapper: {
    flex: 1,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  textInput: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 15,
    lineHeight: 20,
    color: '#000000',
    padding: 0,
    margin: 0,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(26, 130, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
