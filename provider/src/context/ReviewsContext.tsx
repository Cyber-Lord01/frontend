import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import {
  Review,
  DEV_SAMPLE_REVIEWS,
  MOCK_SAMPLE_REVIEWS,
  POST_REPLY_MOCK_MS,
  REPORT_SUBMIT_MOCK_MS,
  ReportSubmission,
} from '../constants/reviews.config';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';

export interface ReviewsContextType {
  reviews: Review[];
  refreshReviews: () => Promise<void>;
  addReply: (reviewId: string, text: string) => void;
  postReply: (reviewId: string, text: string) => Promise<void>;
  reportReview: (submission: ReportSubmission) => Promise<void>;
  getReviewById: (id: string) => Review | undefined;
  resetReviews: () => void;
}

const ReviewsContext = createContext<ReviewsContextType | undefined>(undefined);

export const ReviewsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [reviews, setReviews] = useState<Review[]>(() => {
    return DEV_SAMPLE_REVIEWS ? MOCK_SAMPLE_REVIEWS : [];
  });
  const [reportedReviews, setReportedReviews] = useState<ReportSubmission[]>([]);

  const refreshReviews = useCallback(async () => {
    try {
      const token = await getAuthToken('business');
      if (!token) return;
      const res = await trendApi.business.listReviews();
      if (!res.ok || !res.data) return;
      const rows = extractArray<any>(res.data, ['reviews']);
      if (rows.length === 0) {
        setReviews([]);
        return;
      }

      const mapped: Review[] = rows.map((r: any, idx: number) => ({
        id: String(r.id || `remote-review-${idx}`),
        client: {
          name: r.client_name || r.client || 'Client',
          photoUri: r.client_image || null,
          isVerified: true,
        },
        text: r.comment || '',
        images: Array.isArray(r.images) ? r.images : [],
        createdAt: r.created_at || new Date().toISOString(),
        ...(r.reply && String(r.reply).trim().length > 0
          ? {
              reply: {
                text: String(r.reply).trim(),
                createdAt: r.reply_at || r.created_at || new Date().toISOString(),
              },
            }
          : {}),
      }));
      if (mapped.length > 0) {
        setReviews(mapped);
      }
    } catch {
      // Keep existing reviews resilient if offline
    }
  }, []);

  useEffect(() => {
    refreshReviews();
  }, [refreshReviews]);

  const addReply = useCallback((reviewId: string, text: string) => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        return {
          ...r,
          reply: {
            text: text.trim(),
            createdAt: new Date().toISOString(),
          },
        };
      })
    );
  }, []);

  const postReply = useCallback(
    async (reviewId: string, text: string): Promise<void> => {
      const trimmed = text.trim();
      try {
        const token = await getAuthToken('business');
        if (token && !reviewId.startsWith('rev-')) {
          await trendApi.business.replyReview(reviewId, trimmed).catch(() => null);
        } else {
          await new Promise((resolve) => setTimeout(resolve, POST_REPLY_MOCK_MS));
        }
      } catch {
        // Keep local reply resilient if offline
      }
      addReply(reviewId, trimmed);
    },
    [addReply]
  );

  /**
   * Submit an abusive comment report to live backend moderation + TREND Support inbox
   */
  const reportReview = useCallback(
    async (submission: ReportSubmission): Promise<void> => {
      try {
        const token = await getAuthToken('business');
        if (token) {
          let uploadedUrl: string | null = null;
          if (submission.images && submission.images.length > 0) {
            const up = await trendApi.uploads.uploadMedia(
              submission.images[0],
              'review-report.jpg',
              'image/jpeg',
              'business',
              'report'
            );
            if (up.ok && up.data?.url) uploadedUrl = String(up.data.url);
          }

          const res = await trendApi.reports.reportReview(
            submission.reviewId,
            {
              reason: submission.title || 'Abusive or inappropriate review',
              details: submission.report || '',
            },
            'business'
          );

          // If review ID wasn't found in live DB (e.g. legacy/sample review), still record in support_reports
          if (!res.ok) {
            await trendApi.reports.submit(
              {
                category: 'review_report',
                target_type: 'review',
                target_id: submission.reviewId,
                reason: submission.title || 'Reported client review',
                details: submission.report || '',
                media_url: uploadedUrl,
              },
              'business'
            );
          }
        }
      } catch {
        // Keep local report state resilient if offline
      }
      setReportedReviews((prev) => [...prev, submission]);
    },
    []
  );

  const getReviewById = useCallback(
    (id: string): Review | undefined => {
      return reviews.find((r) => r.id === id);
    },
    [reviews]
  );

  const resetReviews = useCallback(() => {
    setReviews(DEV_SAMPLE_REVIEWS ? MOCK_SAMPLE_REVIEWS : []);
    setReportedReviews([]);
  }, []);

  const value = useMemo(
    () => ({
      reviews,
      refreshReviews,
      addReply,
      postReply,
      reportReview,
      getReviewById,
      resetReviews,
    }),
    [reviews, refreshReviews, addReply, postReply, reportReview, getReviewById, resetReviews]
  );

  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
};

/**
 * Hook to access Reviews state and actions
 * TODO (Backend): Connect to real backend query
 */
export function useReviews(): ReviewsContextType {
  const context = useContext(ReviewsContext);
  if (!context) {
    throw new Error('useReviews must be used within a ReviewsProvider');
  }
  return context;
}
