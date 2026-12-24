import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  Linking,
  Share,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { ArrowLeft, Check, Download, QrCode, Share2 } from 'lucide-react-native';
import { SafeImage } from './ui/SafeImage';
import { useShareStore } from '../utils/shareStore';
import { useNativeDock } from '../utils/useNativeDock';
import {
  buildQrMatrix,
  buildQrSvgPath,
  normalizeShareUrl,
  renderQrCardToPngBlob,
  slugifyFilename,
} from '../utils/qrCode';

const TREND_EMBLEM = require('../../assets/images/icon.png');
const DEFAULT_AVATAR = require('../../assets/images/profile/882a99380ae2d750b39f897365bd1d6083664a3b.jpg');

// ── Figma Vector Icons ──
const CloseIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6 6L18 18M6 18L18 6"
      stroke="#141B34"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CopyIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Rect x="9" y="9" width="11" height="11" rx="2.5" stroke="#141B34" strokeWidth={1.5} />
    <Path
      d="M15 9V6C15 4.89543 14.1046 4 13 4H6C4.89543 4 4 4.89543 4 6V13C4 14.1046 4.89543 15 6 15H9"
      stroke="#141B34"
      strokeWidth={1.5}
      strokeLinecap="round"
    />
  </Svg>
);

// ── Social Media Channels ──
const SOCIALS = [
  {
    id: 'whatsapp',
    name: 'Whatsapp',
    icon: require('../../assets/images/socials/whatsapp.png'),
    getUrl: (url: string, title: string) =>
      `whatsapp://send?text=${encodeURIComponent(`Check out ${title} on Trend: ${url}`)}`,
    fallback: (url: string, title: string) =>
      `https://api.whatsapp.com/send?text=${encodeURIComponent(`Check out ${title} on Trend: ${url}`)}`,
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: require('../../assets/images/socials/facebook.png'),
    getUrl: (url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  {
    id: 'tiktok',
    name: 'Tiktok',
    icon: require('../../assets/images/socials/tiktok.png'),
    getUrl: () => `snssdk1233://`,
    fallback: () => `https://www.tiktok.com`,
  },
  {
    id: 'instagram',
    name: 'instagram',
    icon: require('../../assets/images/socials/instagram.png'),
    getUrl: () => `instagram://app`,
    fallback: () => `https://www.instagram.com`,
  },
];

interface InAppShareModalProps {
  visible?: boolean;
  onClose?: () => void;
  title?: string;
  status?: string;
  statusColor?: string;
  url?: string;
  avatar?: any;
}

export const InAppShareModal: React.FC<InAppShareModalProps> = ({
  visible: propVisible,
  onClose: propOnClose,
  title: propTitle,
  status: propStatus,
  statusColor: propStatusColor,
  url: propUrl,
  avatar: propAvatar,
}) => {
  const { hasDock, dockHeight } = useNativeDock();
  const store = useShareStore();

  const isVisible = propVisible !== undefined ? propVisible : store.isOpen;

  const [viewMode, setViewMode] = useState<'share' | 'qr'>('share');
  const [copied, setCopied] = useState(false);
  const [qrBusy, setQrBusy] = useState<'download' | 'share' | null>(null);
  const [qrDownloadProgress, setQrDownloadProgress] = useState<number | null>(null);
  const [qrFeedback, setQrFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isVisible) {
      setViewMode('share');
      setCopied(false);
      setQrBusy(null);
      setQrDownloadProgress(null);
      setQrFeedback(null);
    }
  }, [isVisible]);

  const handleClose = () => {
    setViewMode('share');
    if (propOnClose) propOnClose();
    store.closeShare();
  };

  const title = propTitle || store.options.title || 'Beauty in white salon';
  const status = propStatus || store.options.status || 'Closed';
  const statusColor = propStatusColor || store.options.statusColor || 'rgba(204, 41, 41, 0.9)';
  const url = normalizeShareUrl(propUrl || store.options.url);
  const avatar = propAvatar || store.options.avatar || DEFAULT_AVATAR;

  const qrData = useMemo(() => {
    const quietZone = 2;
    const matrix = buildQrMatrix(url);
    return {
      totalCells: matrix.size + quietZone * 2,
      path: buildQrSvgPath(matrix, quietZone),
    };
  }, [url]);

  const showTemporaryFeedback = (message: string, durationMs = 3500) => {
    setQrFeedback(message);
    setTimeout(() => setQrFeedback(null), durationMs);
  };

  const notifyQrSavedIfGranted = (filename: string) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof Notification === 'undefined') {
      return;
    }
    if (Notification.permission !== 'granted') return;
    try {
      new Notification('TREND QR code saved', {
        body: `${filename} has been downloaded to your device.`,
        icon: '/assets/images/icon.png',
      });
    } catch {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        await Share.share({ message: url, url });
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore cancelled share/copy
    }
  };

  const handleDownloadQr = async () => {
    if (qrBusy) return;
    setQrBusy('download');
    setQrFeedback(null);
    setQrDownloadProgress(25);
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = await renderQrCardToPngBlob({
          url,
          title,
          logoAsset: TREND_EMBLEM,
        });
        setQrDownloadProgress(75);
        if (blob) {
          const filename = slugifyFilename(title);
          const objectUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
          setQrDownloadProgress(100);
          notifyQrSavedIfGranted(filename);
          showTemporaryFeedback('QR code saved to your device — check Downloads', 4000);
          setTimeout(() => setQrDownloadProgress(null), 900);
        } else {
          setQrDownloadProgress(null);
        }
      } else {
        setQrDownloadProgress(80);
        await Share.share({
          title: `${title} — TREND QR`,
          message: `Scan or open ${title} on TREND: ${url}`,
          url,
        });
        setQrDownloadProgress(100);
        showTemporaryFeedback('QR ready to save or share', 3500);
        setTimeout(() => setQrDownloadProgress(null), 900);
      }
    } catch {
      setQrDownloadProgress(null);
    } finally {
      setQrBusy(null);
    }
  };

  const handleShareQr = async () => {
    if (qrBusy) return;
    setQrBusy('share');
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
        const blob = await renderQrCardToPngBlob({
          url,
          title,
          logoAsset: TREND_EMBLEM,
        });
        const nav = navigator as Navigator & {
          canShare?: (data?: ShareData) => boolean;
        };
        if (blob && typeof File !== 'undefined' && typeof nav.share === 'function') {
          const file = new File([blob], slugifyFilename(title), { type: 'image/png' });
          if (nav.canShare && nav.canShare({ files: [file] })) {
            await nav.share({
              files: [file],
              title,
              text: `Check out ${title} on TREND: ${url}`,
            });
            showTemporaryFeedback('Shared');
            return;
          }
        }
        if (typeof nav.share === 'function') {
          await nav.share({
            title,
            text: `Check out ${title} on TREND`,
            url,
          });
          showTemporaryFeedback('Shared');
          return;
        }
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(url);
          showTemporaryFeedback('Link copied');
        }
      } else {
        await Share.share({
          title,
          message: `Check out ${title} on TREND: ${url}`,
          url,
        });
      }
    } catch {
      // ignore user cancel
    } finally {
      setQrBusy(null);
    }
  };

  const handleSocialClick = async (social: (typeof SOCIALS)[0]) => {
    try {
      const shareUrl = social.getUrl(url, title);
      if (Platform.OS === 'web') {
        const webUrl = social.fallback ? social.fallback(url, title) : shareUrl;
        if (typeof window !== 'undefined') {
          window.open(webUrl, '_blank');
        } else {
          await Linking.openURL(webUrl);
        }
        return;
      }
      const supported = await Linking.canOpenURL(shareUrl);
      if (supported) {
        await Linking.openURL(shareUrl);
      } else if (social.fallback) {
        await Linking.openURL(social.fallback(url, title));
      } else {
        await Share.share({
          message: `${title}: ${url}`,
          url: url,
        });
      }
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="slide"
      statusBarTranslucent={true}
      onRequestClose={viewMode === 'qr' ? () => setViewMode('share') : handleClose}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={styles.backdropTouch}
          activeOpacity={1}
          onPress={handleClose}
        />
        <View
          style={[
            styles.sheetContainer,
            {
              paddingBottom: hasDock
                ? dockHeight + 16
                : Platform.OS === 'ios'
                ? 34
                : 24,
            },
          ]}
        >
          {viewMode === 'share' ? (
            <>
              {/* ── Header: Title & Close Button ── */}
              <View style={styles.headerRow}>
                <Text style={styles.headerTitle}>Share with</Text>

                <TouchableOpacity
                  style={styles.closeButton}
                  activeOpacity={0.7}
                  onPress={handleClose}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <CloseIcon />
                </TouchableOpacity>
              </View>

              {/* ── Socials Row (Whatsapp, Facebook, Tiktok, Instagram) ── */}
              <View style={styles.socialsRow}>
                {SOCIALS.map((social) => (
                  <TouchableOpacity
                    key={social.id}
                    style={styles.socialItem}
                    activeOpacity={0.8}
                    onPress={() => handleSocialClick(social)}
                  >
                    <SafeImage
                      source={social.icon}
                      style={styles.socialIcon}
                      resizeMode="contain"
                    />
                    <Text style={styles.socialLabel}>{social.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* ── Divider Line ── */}
              <View style={styles.dividerLine} />

              {/* ── Copy Link & Generate QR Code Section ── */}
              <View style={styles.copySection}>
                <View style={styles.copyLabelRow}>
                  <Text style={styles.copyLabel}>Copy Link</Text>
                  {copied && (
                    <View style={styles.copiedFeedback}>
                      <Check size={12} color="#0C790C" strokeWidth={2.5} />
                      <Text style={styles.copiedFeedbackText}>Copied</Text>
                    </View>
                  )}
                </View>

                <View style={styles.linkContainer}>
                  <Text
                    style={styles.linkText}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {url}
                  </Text>

                  <TouchableOpacity
                    style={styles.copyButton}
                    activeOpacity={0.7}
                    onPress={handleCopyLink}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    {copied ? (
                      <Check size={20} color="#0C790C" strokeWidth={2.5} />
                    ) : (
                      <CopyIcon />
                    )}
                  </TouchableOpacity>
                </View>

                {/* ── Generate QR Code Pill (40px below Copy Link box) ── */}
                <TouchableOpacity
                  style={styles.qrTriggerButton}
                  activeOpacity={0.75}
                  onPress={() => setViewMode('qr')}
                  accessibilityRole="button"
                  accessibilityLabel="Generate QR code"
                >
                  <Text style={styles.qrTriggerText}>Generate QR code</Text>
                  <View style={styles.copyButton}>
                    <QrCode size={22} color="#141B34" strokeWidth={1.75} />
                  </View>
                </TouchableOpacity>
              </View>

              {/* ── Entity Preview Row (Bottom: Avatar + Title + Status) ── */}
              <View style={styles.entityRow}>
                <SafeImage
                  source={avatar}
                  style={styles.entityAvatar}
                  resizeMode="cover"
                />

                <View style={styles.entityInfo}>
                  <Text style={styles.entityTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={[styles.entityStatus, { color: statusColor }]}>
                    {status}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <>
              {/* ── QR Header: Back Button, Title & Close Button ── */}
              <View style={styles.headerRow}>
                <TouchableOpacity
                  style={styles.backButton}
                  activeOpacity={0.7}
                  onPress={() => setViewMode('share')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Back to share options"
                >
                  <ArrowLeft size={20} color="#141B34" strokeWidth={1.8} />
                </TouchableOpacity>

                <Text style={styles.headerTitle}>QR Code</Text>

                <TouchableOpacity
                  style={styles.closeButton}
                  activeOpacity={0.7}
                  onPress={handleClose}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Close share modal"
                >
                  <CloseIcon />
                </TouchableOpacity>
              </View>

              {/* ── QR Card Body ── */}
              <View style={styles.qrBody}>
                <View style={styles.qrMetaBlock}>
                  <Text style={styles.qrEntityTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text
                    style={styles.qrUrlText}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {url}
                  </Text>
                </View>

                <View style={styles.qrFrame}>
                  <Svg
                    width={188}
                    height={188}
                    viewBox={`0 0 ${qrData.totalCells} ${qrData.totalCells}`}
                  >
                    <Rect
                      x="0"
                      y="0"
                      width={qrData.totalCells}
                      height={qrData.totalCells}
                      fill="#FFFFFF"
                    />
                    <Path d={qrData.path} fill="#000814" />
                  </Svg>

                  <View style={styles.qrCenterBadge} pointerEvents="none">
                    <SafeImage
                      source={TREND_EMBLEM}
                      style={styles.qrCenterLogo}
                      resizeMode="cover"
                    />
                  </View>
                </View>

                {qrDownloadProgress !== null ? (
                  <View style={styles.qrProgressBox}>
                    <View style={styles.qrProgressHeader}>
                      <Text style={styles.qrProgressLabel}>
                        {qrDownloadProgress >= 100
                          ? 'QR code downloaded'
                          : 'Saving QR code to device...'}
                      </Text>
                      <Text style={styles.qrProgressPercent}>{qrDownloadProgress}%</Text>
                    </View>
                    <View style={styles.qrProgressTrack}>
                      <View
                        style={[
                          styles.qrProgressFill,
                          qrDownloadProgress >= 100 && styles.qrProgressFillDone,
                          { width: `${qrDownloadProgress}%` as any },
                        ]}
                      />
                    </View>
                  </View>
                ) : qrFeedback ? (
                  <View style={styles.qrToastBanner}>
                    <Check size={15} color="#0C790C" strokeWidth={2.5} />
                    <Text style={styles.qrToastText}>{qrFeedback}</Text>
                  </View>
                ) : (
                  <Text style={styles.qrHintText}>
                    Scan with any camera to open on TREND
                  </Text>
                )}

                <View style={styles.qrActionsRow}>
                  <TouchableOpacity
                    style={styles.qrSecondaryButton}
                    activeOpacity={0.75}
                    onPress={handleDownloadQr}
                    disabled={qrBusy !== null}
                  >
                    {qrBusy === 'download' ? (
                      <ActivityIndicator size="small" color="#141B34" />
                    ) : (
                      <>
                        <Download size={18} color="#141B34" strokeWidth={1.9} />
                        <Text style={styles.qrSecondaryButtonText}>Download QR</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.qrPrimaryButton}
                    activeOpacity={0.8}
                    onPress={handleShareQr}
                    disabled={qrBusy !== null}
                  >
                    {qrBusy === 'share' ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Share2 size={18} color="#FFFFFF" strokeWidth={1.9} />
                        <Text style={styles.qrPrimaryButtonText}>Share QR</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 8, 20, 0.45)',
    justifyContent: 'flex-end',
    ...Platform.select({
      web: {
        position: 'fixed' as any,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99999,
      },
    }),
  },
  backdropTouch: {
    flex: 1,
    width: '100%',
  },
  sheetContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    gap: 18,
    shadowColor: 'rgba(0, 8, 20, 0.15)',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },

  // ── Header Row ──
  headerRow: {
    height: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    position: 'relative',
  },
  headerTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: '#000000',
    textAlign: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    top: 4,
    width: 40,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    right: 16,
    top: 4,
    width: 40,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Socials Row ──
  socialsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    height: 72,
  },
  socialItem: {
    alignItems: 'center',
    gap: 6,
    width: 68,
  },
  socialIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  socialLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.3,
    color: '#000000',
    textAlign: 'center',
  },

  // ── Divider ──
  dividerLine: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },

  // ── Copy Link & Generate QR Section ──
  copySection: {
    paddingHorizontal: 16,
  },
  copyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  copyLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: '#000000',
  },
  copiedFeedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(207, 237, 207, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  copiedFeedbackText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 11,
    lineHeight: 14,
    color: '#0C790C',
  },
  linkContainer: {
    width: '100%',
    height: 56,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  linkText: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: '#000000',
  },
  copyButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrTriggerButton: {
    marginTop: 40,
    width: '100%',
    height: 56,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  qrTriggerText: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: '#000000',
  },

  // ── Entity Preview Row ──
  entityRow: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingTop: 6,
  },
  entityAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
  },
  entityInfo: {
    flex: 1,
    gap: 2,
  },
  entityTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: '#000000',
  },
  entityStatus: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
  },

  // ── QR Card View ──
  qrBody: {
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 16,
  },
  qrMetaBlock: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  qrEntityTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '600',
    fontSize: 16,
    lineHeight: 22,
    color: '#000814',
    textAlign: 'center',
  },
  qrUrlText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    color: '#6B7280',
    textAlign: 'center',
    maxWidth: '92%',
  },
  qrFrame: {
    width: 214,
    height: 214,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(20, 27, 52, 0.10)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: 'rgba(0, 8, 20, 0.08)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
  },
  qrCenterBadge: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    padding: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrCenterLogo: {
    width: 38,
    height: 38,
    borderRadius: 8,
  },
  qrHintText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
  qrProgressBox: {
    width: '100%',
    gap: 6,
  },
  qrProgressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qrProgressLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    color: '#141B34',
  },
  qrProgressPercent: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '600',
    fontSize: 12,
    lineHeight: 16,
    color: '#000814',
  },
  qrProgressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0, 8, 20, 0.08)',
    overflow: 'hidden',
  },
  qrProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#000814',
  },
  qrProgressFillDone: {
    backgroundColor: '#0C790C',
  },
  qrToastBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(207, 237, 207, 0.96)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  qrToastText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    color: '#0C790C',
    flexShrink: 1,
  },
  qrActionsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  qrSecondaryButton: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  qrSecondaryButtonText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    color: '#141B34',
  },
  qrPrimaryButton: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#000814',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  qrPrimaryButtonText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    color: '#FFFFFF',
  },
});

export default InAppShareModal;
