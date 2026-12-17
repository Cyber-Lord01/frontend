import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import Svg, { Path, Circle } from 'react-native-svg';

import { NativeDockSpacer } from '../../components/NativeDockSpacer';

// Master Typography Fonts per Provider Platform Mandate
const FONT_MEDIUM = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium';
const FONT_REGULAR = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular';
const FONT_SEMIBOLD = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_600SemiBold';

function ArrowLeftIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5M11 6l-6 6 6 6"
        stroke="#000814"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ShareIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="18" cy="5" r="3" stroke="#141B34" strokeWidth="1.5" />
      <Circle cx="6" cy="12" r="3" stroke="#141B34" strokeWidth="1.5" />
      <Circle cx="18" cy="19" r="3" stroke="#141B34" strokeWidth="1.5" />
      <Path
        d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"
        stroke="#141B34"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

interface TermSubSection {
  heading: string;
  intro?: string;
  bullets?: string[];
  content?: string;
  outro?: string;
}

interface TermSection {
  title: string;
  content?: string;
  intro?: string;
  bullets?: string[];
  outro?: string;
  subSections?: TermSubSection[];
}

// ── BUSINESS OWNER TERMS OF SERVICE (1:1 Official Document — 21 Sections) ──
const BUSINESS_OWNER_SECTIONS: TermSection[] = [
  {
    title: '1. Eligibility – Age Requirement',
    content:
      'To open and operate a salon or business portfolio on Trend, you must be at least 23 years of age.\n\nBy registering a business on Trend, you confirm that you meet this age requirement.',
  },
  {
    title: '2. Accurate Business Information',
    content:
      'You must provide true, complete, and up-to-date information about your business.\n\nAny incorrect or misleading information is provided at your own risk. Trend is not responsible for issues arising from inaccurate business details.',
  },
  {
    title: '3. Business / Property Ownership',
    content:
      'You may only list a salon, business, or property on Trend if you own it or have the real owner’s permission.\n\nIf you upload a business or property that does not belong to you without the real owner’s consent, Trend will not take part in any ownership dispute.\n\nTrend will ban the account from the Platform.',
  },
  {
    title: '4. Edit Business Profile',
    content:
      'You may update your business information through the “Edit Business Profile” section.\n\nBusiness profile information can only be changed once every six (6) months.',
  },
  {
    title: '5. Posting Services and Work',
    intro:
      'The section for posting images and services is strictly for content related to the services you actually offer at your place of business.',
    bullets: [
      'You may only post services you provide or completed work that reflects your actual offerings.',
      'You are fully responsible for the content you upload.',
      'Do not post images, descriptions, or content that do not represent the services available at your business.',
    ],
    outro:
      'Fabricated images of salons or services used only to impress clients or attract bookings are entirely at the business owner’s own risk.\n\nIf Trend discovers such fabricated content, the account will be banned.',
  },
  {
    title: '6. Staff Management',
    content:
      'In the Staff Management section, you may add staff members who will be visible to clients and can be booked for both in-person and home services.',
    intro: 'You are solely responsible for:',
    bullets: [
      'Hiring qualified, experienced, and professional staff',
      'Ensuring staff have no serious criminal records',
      'Ensuring staff meet acceptable standards of safety and quality',
    ],
    subSections: [
      {
        heading: 'Client Complaints & Internal Disputes',
        intro: 'If a client files a valid complaint against a staff member you added, Trend may:',
        bullets: [
          'Remove the staff member from the Platform',
          'Impose a fine on your business account',
        ],
        outro:
          'Staff maltreatment or internal disputes between you and your staff are solely between you and the staff member. Trend will not intervene.',
      },
    ],
  },
  {
    title: '7. Staff Content Approval & Posting Guidelines (“Post Work”)',
    content:
      'Staff members may request to post completed work on their portfolio through the “Post Work” section.\n\nAs the Business Owner, you are fully responsible for reviewing and either approving or declining any content a staff member wants to post before it becomes visible on the Platform.',
    subSections: [
      {
        heading: 'Staff Posting Guidelines',
        intro: 'All content posted by staff must follow these rules:',
        bullets: [
          'Content must only show services that were actually performed and that the business legitimately offers.',
          'Images and descriptions must be professional, clear, and appropriate.',
          'Content must not contain any hazardous, sensitive, explicit, violent, misleading, or illegal material.',
          'Content must not show minors in any inappropriate context.',
          'Content must not promote unlicensed medical, surgical, or aesthetic procedures.',
          'Content must not be deceptive or misrepresent the quality or results of a service.',
          'Staff may only post work that is relevant to their role and the services they are authorized to perform under your business.',
        ],
      },
      {
        heading: 'Consequences of Violation',
        intro:
          'If a staff member posts content that violates these guidelines (especially hazardous, sensitive, or prohibited content):',
        bullets: [
          'Your business will be fined.',
          'The staff member will be permanently terminated from Trend.',
          'Repeated or serious violations may also lead to suspension or termination of your business account.',
        ],
        outro:
          'You are expected to actively monitor and control what your staff post. Failure to properly review and approve content does not remove your responsibility.',
      },
    ],
  },
  {
    title: '8. Pricing and Services',
    content:
      'When you add a service and publish it for booking, the price you set is the price that will be displayed publicly.\n\nTrend does not alter or change the price of any service after you have published it.\n\nTrend will not add discounts to your listed services without your permission.',
  },
  {
    title: '9. Commission and Cancellations',
    content:
      'Trend collects a commission from all successfully completed appointments.\n\nTrend is responsible for handling fees related to appointments that are properly cancelled through the official cancellation feature inside the Trend app (in accordance with the Platform’s cancellation policy).',
  },
  {
    title: '10. Weekly Cancellation Points',
    intro: 'Business owners receive 3 free cancellation points per week.',
    bullets: [
      'These points allow up to 3 appointment cancellations in a week at no charge.',
      'Unused points do not increase and do not carry over to the next week.',
      'Once the 3 points are used, each further cancellation in that week will be charged ₦30.',
      'At the start of the following week, the 3 free points reset.',
      'Any cancellation made after the free points are exhausted will continue to attract the ₦30 charge until the new week’s points become available.',
    ],
  },
  {
    title: '11. Communication with Clients',
    content:
      'You must be careful and professional in your use of words when communicating with clients through the in-app messaging system.\n\nAnything that happens outside Trend’s messaging platform is outside our responsibility and is solely between you and the client.\n\nYou are also expected to respond to client feedback and reviews in a professional and respectful manner.\n\nBusiness owners are not prevented from privately attending to members of Trend outside the Trend platform.\n\nHowever, any issue that arises from such private arrangements does not concern Trend in any way.',
  },
  {
    title: '12. Support',
    content:
      'Business owners can reach out to Trend for support through the in-app messaging section known as Message.',
  },
  {
    title: '13. Business Status (Open / Closed)',
    content:
      'If your business is closed but you leave the “Open” status active on the Platform, you do so entirely at your own risk.\n\nTrend has no control over this and bears no responsibility or liability to your business for any issues that arise.',
  },
  {
    title: '14. Prohibited and Illegal Services',
    content:
      'You are strictly prohibited from listing, promoting, or offering any service that is illegal, unlicensed, or prohibited under applicable laws and regulations.\n\nYou are solely responsible for ensuring that every service you list on Trend is lawful and, where required, properly licensed or certified.\n\nIf you offer a prohibited or unlicensed service and any incident or complaint arises from it, Trend may take action against your account. This may include fining your business, suspending your account, or terminating your business from the Platform until further notice.\n\nTrend reserves the right to remove any prohibited listing, suspend or permanently ban accounts involved, and report matters to the relevant authorities where required by law.',
  },
  {
    title: '15. Content Responsibility',
    content:
      'You are fully responsible for all content associated with your business on Trend, including content uploaded by you or approved by you from your staff.\n\nThis includes (but is not limited to) service descriptions, photos, videos, and any other materials displayed on your portfolio.',
    subSections: [
      {
        heading: 'AI-Generated Images and Copyright',
        content:
          'The use of AI-generated images is allowed but is done entirely at your own risk.\n\nYou are solely responsible for ensuring that any AI-generated content you upload does not infringe on the copyrights, trademarks, or intellectual property rights of any third party.\n\nTrend does not own, verify, or take responsibility for AI-generated images uploaded by business owners or their staff.\n\nIf any copyright claim, dispute, or legal issue arises from the use of AI-generated images on your portfolio, you accept full liability. Trend shall not be held responsible for any such claims.\n\nYou must ensure that all content (including AI-generated content) is accurate, appropriate, and does not violate any applicable laws or these Terms.',
      },
    ],
  },
  {
    title: '16. Payout and Payment Handling',
    content:
      'When a client books and pays for an appointment on Trend, the full payment is received and held by Trend.\n\nThe payment will only be released to you after the appointment has been successfully completed.\n\nUpon completion, Trend will automatically deduct its commission (based on the agreed rate) and release the remaining balance to your linked account.\n\nIf a client cancels the appointment through the official cancellation process on the Platform, Trend will refund the client in accordance with the applicable cancellation policy.\n\nYou are responsible for ensuring that your payout details are accurate and up to date so that funds can be released correctly after completed appointments.',
  },
  {
    title: '17. “Service Completed” Button',
    content:
      'It is the business owner’s responsibility to ensure that the client clicks the “Service Completed” button after the service is finished.\n\nTrend built this system for the safety of both clients and business owners.\n\nIf a business owner allows a client to leave without clicking the button for any personal reason, that is outside Trend’s responsibility.\n\nPayment is released to the business owner only after the “Service Completed” button is clicked.\n\nThe button remains available for the client to click even if the client has exited the app.',
  },
  {
    title: '18. Limitation of Liability',
    content:
      'Trend is a technology platform that connects clients with independent businesses and service providers.\n\nWe are not responsible for the quality, safety, outcome, or conduct of any service you provide, or for disputes between you and clients or staff.',
  },
  {
    title: '19. Account Suspension and Termination',
    intro:
      'Trend reserves the right to suspend or permanently terminate your business account for violation of these Terms, including but not limited to:',
    bullets: [
      'Posting prohibited or illegal content',
      'Hiring unsuitable staff that results in serious client complaints',
      'Failure to maintain commission payment obligations',
      'Providing false business information',
      'Uploading fabricated images of salons or services',
      'Listing a business or property without ownership or permission',
      'Any activity that puts clients or the Platform at risk',
    ],
  },
  {
    title: '20. Changes to These Terms',
    content:
      'We may update these Terms from time to time. Continued use of the Platform after changes constitutes acceptance of the updated Terms.',
  },
  {
    title: '21. Contact',
    content:
      'For questions regarding these Terms, please contact us through the in-app support feature or the in-app Message section.',
  },
];

// ── STAFF TERMS OF SERVICE (1:1 Client Spec) ──
const STAFF_TERMS_SECTIONS: TermSection[] = [
  {
    title: '1. Your Role as Staff',
    content:
      'You are added to Trend by a Business Owner. Trend is not your employer. Your working relationship, pay, schedule, and employment terms are solely between you and the Business Owner.',
  },
  {
    title: '2. Staff Code of Conduct',
    intro:
      'As a staff member on Trend, you are expected to maintain a high standard of professional behavior at all times. This Code of Conduct applies whenever you are representing the business or interacting with clients through the Platform.\n\nYou must:',
    bullets: [
      'Always treat clients with respect, politeness, calmness, and professionalism',
      'Communicate clearly and courteously',
      'Be punctual and reliable for all scheduled appointments',
      'Maintain appropriate personal hygiene and professional appearance when providing services',
      'Respect client privacy and keep their personal information confidential',
      'Be honest about services, results, and limitations',
      'Follow the instructions and standards set by the Business Owner',
      'Avoid any form of harassment, discrimination, aggression, or inappropriate behavior',
      'Use the Platform responsibly and only for legitimate service-related activities',
    ],
    outro:
      'Failure to follow this Code of Conduct may result in removal from the business, suspension, or permanent termination of your access on Trend.',
  },
  {
    title: '3. Professional Conduct',
    content:
      'You are expected to behave in a polite, calm, nice, and professional manner with all clients at all times. Clients can leave feedback and reviews after appointments. Negative or unprofessional behavior can embarrass the business you work for and may affect your position.',
  },
  {
    title: '4. Visibility to Business Owner',
    content:
      'Everything you do on the Platform in relation to the business (including appointments, messages, status updates, and content submissions) can be seen by the Business Owner. Act with the understanding that your actions are visible to your boss.',
  },
  {
    title: '5. Appointments and Reliability',
    content:
      'You are expected to honor appointments assigned to you. Missed appointments negatively affect the business and can also affect your role or continued access on the Platform.',
  },
  {
    title: '6. Post Work Section',
    content:
      'The “Post Work” section is strictly for posting services you have performed. Any content you submit must be reviewed and approved by the Business Owner before it becomes public on the Platform. You are not allowed to publish content without the Business Owner’s approval.',
  },
  {
    title: '7. Content Rules',
    intro: 'When submitting content for approval, you must ensure that:',
    bullets: [
      'It only shows real services you have performed',
      'It is professional and appropriate',
      'It does not contain sensitive, hazardous, explicit, misleading, or illegal material',
      'It does not involve minors in any inappropriate way',
    ],
    outro:
      'The Business Owner is responsible for final approval, but you remain responsible for the content you submit.',
  },
  {
    title: '8. Communication with Clients',
    content:
      'All communication with clients should remain professional and respectful. Use the in-app messaging system appropriately. Anything that happens outside the Trend messaging platform is outside Trend’s responsibility.',
  },
  {
    title: '9. Client Information and Privacy',
    content:
      'You may have access to certain client information for the purpose of providing services. You must keep all client information confidential and use it only for the intended service. You are not allowed to share, misuse, or store client data outside the Platform without proper authorization.',
  },
  {
    title: '10. Prohibited Behavior',
    intro: 'You must not:',
    bullets: [
      'Be rude, aggressive, or unprofessional toward clients',
      'Miss appointments without valid reason and proper communication',
      'Post or submit inappropriate content',
      'Misrepresent services or results',
      'Engage in any illegal or prohibited activity on the Platform',
    ],
  },
  {
    title: '11. Consequences of Violation',
    intro: 'Violation of these Terms may result in:',
    bullets: [
      'Removal from the business on Trend',
      'Permanent termination of your staff access on the Platform',
      'Possible impact on the Business Owner’s account (as outlined in the Business Owner Terms)',
    ],
  },
  {
    title: '12. Limitation of Liability',
    content:
      'Trend is a technology platform that connects clients with businesses and their staff. Trend is not responsible for your conduct, the quality of services you provide, or any disputes between you, the Business Owner, or clients.',
  },
  {
    title: '13. Changes to These Terms',
    content:
      'We may update these Terms from time to time. Continued use of the Platform as staff after changes constitutes acceptance of the updated Terms.',
  },
  {
    title: '14. Contact',
    content:
      'For questions regarding these Terms, please contact us through the in-app support feature or speak with your Business Owner.',
  },
];

export interface ProviderTermsPolicyScreenProps {
  isStaff?: boolean;
}

// Populate with exact Refund Policy copy for Apple App Store compliance
export const PROVIDER_REFUND_POLICY = '';

export function ProviderTermsPolicyScreen({ isStaff = false }: ProviderTermsPolicyScreenProps) {
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams<{ isStaff?: string; mode?: string }>();

  // Determine active view mode: Staff vs Business Owner
  const staffMode = isStaff || params.isStaff === 'true' || params.mode === 'staff';
  const baseSections = staffMode ? STAFF_TERMS_SECTIONS : BUSINESS_OWNER_SECTIONS;
  const sections =
    !staffMode && PROVIDER_REFUND_POLICY.trim().length > 0
      ? [
          ...baseSections,
          {
            title: `${baseSections.length + 1}. Refund Policy`,
            content: PROVIDER_REFUND_POLICY,
          },
        ]
      : baseSections;
  const pageTitle = staffMode ? 'Staff Terms of Service' : 'Terms of Service';
  const bannerHeading = staffMode
    ? 'TREND – STAFF TERMS OF SERVICE'
    : 'TREND – BUSINESS OWNER TERMS OF SERVICE';
  const bannerIntro = staffMode
    ? 'Welcome to Trend. These Terms of Service (“Terms”) govern your access to and use of the Trend Platform as a Staff member of a registered business. By accepting an invitation to join a business or using the Platform as staff, you agree to these Terms.'
    : 'Welcome to Trend. These Terms of Service govern your access to and use of the Trend Platform as a Business Owner / Service Provider. By creating a business portfolio or using the Platform, you agree to these Terms.';

  const handleShare = async () => {
    try {
      await Share.share({
        message: staffMode
          ? 'Review the Trend Staff Terms of Service: https://trend.org.ng/partner/staff-terms-policy'
          : 'Review the Trend Business Owner Terms of Service: https://trend.org.ng/partner/terms-policy',
      });
    } catch {
      // Ignored
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      {/* ── Fixed Header (height: 64px) ── */}
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => safeRouter.back()}
          style={styles.headerButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeftIcon size={24} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{pageTitle}</Text>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleShare}
          style={styles.headerButton}
          accessibilityRole="button"
          accessibilityLabel="Share terms and policy"
        >
          <ShareIcon size={24} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Heading Banner ── */}
        <View style={styles.bannerContainer}>
          <Text style={styles.bannerTitle}>{bannerHeading}</Text>
          <Text style={styles.bannerIntro}>{bannerIntro}</Text>
          {staffMode && (
            <Text style={styles.bannerDate}>Last updated: March 12, 2026</Text>
          )}
        </View>

        {/* ── Content Sections (Headers: 20px, Body: 16px, Distance to body: 16px, Between sections: 40px) ── */}
        {sections.map((sec, idx) => (
          <View key={idx} style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>{sec.title}</Text>

            {/* Direct paragraph content */}
            {sec.content ? (
              sec.content.split('\n\n').map((paragraph, pIdx) => (
                <Text key={pIdx} style={styles.sectionBody}>
                  {paragraph}
                </Text>
              ))
            ) : null}

            {/* Intro before bullet list */}
            {sec.intro ? (
              <Text style={styles.sectionBody}>{sec.intro}</Text>
            ) : null}

            {/* Bullet list items */}
            {sec.bullets && sec.bullets.length > 0 ? (
              <View style={styles.bulletList}>
                {sec.bullets.map((item, bIdx) => (
                  <View key={bIdx} style={styles.bulletItem}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{item}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Outro after bullet list */}
            {sec.outro ? (
              sec.outro.split('\n\n').map((paragraph, oIdx) => (
                <Text key={`outro-${oIdx}`} style={styles.sectionBody}>
                  {paragraph}
                </Text>
              ))
            ) : null}

            {/* Sub-sections (e.g. Staff Posting Guidelines, Consequences, AI Copyright) */}
            {sec.subSections && sec.subSections.length > 0
              ? sec.subSections.map((sub, sIdx) => (
                  <View key={`sub-${sIdx}`} style={styles.subSectionBlock}>
                    <Text style={styles.subSectionHeading}>{sub.heading}</Text>
                    {sub.content
                      ? sub.content.split('\n\n').map((paragraph, pIdx) => (
                          <Text key={`sc-${pIdx}`} style={styles.sectionBody}>
                            {paragraph}
                          </Text>
                        ))
                      : null}
                    {sub.intro ? <Text style={styles.sectionBody}>{sub.intro}</Text> : null}
                    {sub.bullets && sub.bullets.length > 0 ? (
                      <View style={styles.bulletList}>
                        {sub.bullets.map((item, bIdx) => (
                          <View key={`sb-${bIdx}`} style={styles.bulletItem}>
                            <Text style={styles.bulletDot}>•</Text>
                            <Text style={styles.bulletText}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                    {sub.outro
                      ? sub.outro.split('\n\n').map((paragraph, oIdx) => (
                          <Text key={`so-${oIdx}`} style={styles.sectionBody}>
                            {paragraph}
                          </Text>
                        ))
                      : null}
                  </View>
                ))
              : null}
          </View>
        ))}
      </ScrollView>

      <NativeDockSpacer />
    </SafeAreaView>
  );
}

export default ProviderTermsPolicyScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  subSectionBlock: {
    marginTop: 8,
    gap: 10,
  },
  subSectionHeading: {
    fontFamily: FONT_SEMIBOLD,
    fontWeight: '600',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  header: {
    height: 64,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  headerButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  headerTitle: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#000814',
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  // Spacing between one header from another is 40px
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 60,
    gap: 40,
  },
  bannerContainer: {
    gap: 16,
  },
  bannerTitle: {
    fontFamily: FONT_SEMIBOLD,
    fontWeight: '600',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 0.2,
    color: '#000814',
  },
  bannerIntro: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'justify',
  },
  bannerDate: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  // Distance from header to body text is 16px
  sectionBlock: {
    gap: 16,
  },
  // Headers are strictly 20px
  sectionHeading: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000814',
  },
  // Body text is strictly 16px
  sectionBody: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'justify',
  },
  bulletList: {
    gap: 12,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    fontFamily: FONT_REGULAR,
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  bulletText: {
    flex: 1,
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'justify',
  },
});
