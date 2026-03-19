import type { PersonAnalysis } from '../types';

export interface PeopleResultsDisplayProps {
  analysis: PersonAnalysis;
  isLoading: boolean;
}

/* ------------------------------------------------------------------ */
/*  Loading Skeleton                                                   */
/* ------------------------------------------------------------------ */

function LoadingSkeleton() {
  return (
    <div style={styles.container} data-testid="people-results-loading">
      {/* Person description skeleton */}
      <div style={{ ...styles.skeletonBlock, width: '60%', height: 28, marginBottom: 8 }} />
      <div style={{ ...styles.skeletonBlock, width: '80%', height: 20, marginBottom: 28 }} />

      {/* Rating skeleton */}
      <div style={{ ...styles.skeletonBlock, width: '40%', height: 18, marginBottom: 14 }} />
      <div style={{ ...styles.skeletonBlock, width: '100%', height: 24, marginBottom: 28 }} />

      {/* Details skeleton */}
      <div style={{ ...styles.skeletonBlock, width: '40%', height: 18, marginBottom: 14 }} />
      <div style={styles.detailsGrid}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} style={{ ...styles.skeletonBlock, height: 56, borderRadius: 10 }} />
        ))}
      </div>

      {/* Commentary skeleton */}
      <div style={{ ...styles.skeletonBlock, width: '45%', height: 18, marginTop: 28, marginBottom: 14 }} />
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} style={{ ...styles.skeletonBlock, height: 16, marginBottom: 10 }} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function RatingBar({ rating }: { rating: number }) {
  const pct = Math.min((rating / 10) * 100, 100);
  return (
    <div style={styles.ratingRow} data-testid="hairstyle-rating">
      <div style={styles.ratingLabelRow}>
        <span style={styles.ratingLabel}>Hairstyle Rating</span>
        <span style={styles.ratingValue} data-testid="rating-value">
          {rating}/10
        </span>
      </div>
      <div style={styles.barTrack} role="progressbar" aria-valuenow={rating} aria-valuemin={0} aria-valuemax={10}>
        <div style={{ ...styles.barFill, width: `${pct}%` }} />
      </div>
    </div>
  );
}

function DetailCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.detailCard} data-testid="detail-card">
      <span style={styles.detailLabel}>{label}</span>
      <span style={styles.detailValue}>{value}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export function PeopleResultsDisplay({ analysis, isLoading }: PeopleResultsDisplayProps) {
  if (isLoading) {
    return <LoadingSkeleton />;
  }

  const { hairstyleDetails } = analysis;

  return (
    <div style={styles.container} data-testid="people-results-display">
      {/* Person Description */}
      <section style={styles.section}>
        <h1 style={styles.personDescription} data-testid="person-description">
          {analysis.personDescription}
        </h1>
      </section>

      {/* Hairstyle Verdict */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Verdict</h2>
        <p style={styles.verdict} data-testid="hairstyle-verdict">
          {analysis.hairstyleVerdict}
        </p>
        <RatingBar rating={analysis.hairstyleRating} />
      </section>

      {/* Hairstyle Details */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Hairstyle Details</h2>
        <div style={styles.detailsGrid} data-testid="hairstyle-details">
          <DetailCard label="Style" value={hairstyleDetails.style} />
          <DetailCard label="Color" value={hairstyleDetails.color} />
          <DetailCard label="Length" value={hairstyleDetails.length} />
          <DetailCard label="Texture" value={hairstyleDetails.texture} />
        </div>
      </section>

      {/* Notable Features */}
      {hairstyleDetails.notableFeatures.length > 0 && (
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Notable Features</h2>
          <div style={styles.featuresRow} data-testid="notable-features">
            {hairstyleDetails.notableFeatures.map((feature, i) => (
              <span key={i} style={styles.featureChip} data-testid="notable-feature">
                {feature}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Style Commentary */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Style Commentary</h2>
        <ul style={styles.commentaryList} data-testid="style-commentary">
          {analysis.styleCommentary.map((comment, i) => (
            <li key={i} style={styles.commentaryItem} data-testid="style-comment">
              <span style={styles.commentaryBullet} aria-hidden="true">✦</span>
              {comment}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: '100%',
    maxWidth: 480,
    margin: '0 auto',
    padding: '24px 20px',
    overflowY: 'auto',
    WebkitOverflowScrolling: 'touch',
  },
  section: {
    marginBottom: 28,
  },

  /* Person description */
  personDescription: {
    margin: 0,
    fontSize: 26,
    fontWeight: 700,
    color: '#f5f0e8',
    letterSpacing: 0.3,
  },

  /* Section titles */
  sectionTitle: {
    margin: '0 0 12px',
    fontSize: 15,
    fontWeight: 600,
    color: 'rgba(200, 170, 100, 0.9)',
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },

  /* Verdict */
  verdict: {
    margin: '0 0 16px',
    fontSize: 18,
    fontWeight: 600,
    fontStyle: 'italic' as const,
    color: '#f5f0e8',
    lineHeight: 1.5,
  },

  /* Rating */
  ratingRow: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  },
  ratingLabelRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  ratingLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: 'rgba(245, 240, 232, 0.8)',
  },
  ratingValue: {
    fontSize: 13,
    fontWeight: 600,
    color: '#f5f0e8',
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    background: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
    background: 'linear-gradient(90deg, rgba(200, 170, 100, 0.7), rgba(200, 170, 100, 0.95))',
    transition: 'width 0.6s ease',
  },

  /* Details grid */
  detailsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 10,
  },
  detailCard: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(200, 170, 100, 0.12)',
    borderRadius: 10,
  },
  detailLabel: {
    fontSize: 11,
    color: 'rgba(245, 240, 232, 0.5)',
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f5f0e8',
  },

  /* Notable features */
  featuresRow: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  featureChip: {
    display: 'inline-block',
    padding: '4px 10px',
    fontSize: 12,
    fontWeight: 500,
    color: 'rgba(200, 170, 100, 0.95)',
    background: 'rgba(200, 170, 100, 0.1)',
    border: '1px solid rgba(200, 170, 100, 0.2)',
    borderRadius: 20,
  },

  /* Style commentary */
  commentaryList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  commentaryItem: {
    display: 'flex',
    gap: 8,
    marginBottom: 10,
    fontSize: 14,
    lineHeight: 1.6,
    color: 'rgba(245, 240, 232, 0.85)',
  },
  commentaryBullet: {
    flexShrink: 0,
    color: 'rgba(200, 170, 100, 0.7)',
    fontSize: 10,
    lineHeight: '22px',
  },

  /* Loading skeleton */
  skeletonBlock: {
    background: 'linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 75%)',
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.5s ease-in-out infinite',
    borderRadius: 6,
    height: 16,
  },
};
