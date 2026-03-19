import type { DishAnalysis, Ingredient, AnalysisResult, AnalysisMode } from '../types';
import { isPersonAnalysis } from '../types';
import { PeopleResultsDisplay } from './PeopleResultsDisplay';

export interface ResultsDisplayProps {
  analysis: AnalysisResult;
  isLoading: boolean;
  mode?: AnalysisMode;
}

/** Color map for ingredient categories */
const CATEGORY_COLORS: Record<Ingredient['category'], string> = {
  protein: '#e8a87c',
  vegetable: '#85b77b',
  grain: '#d4a843',
  dairy: '#c9b8e8',
  spice: '#e07b5a',
  sauce: '#c8886e',
  other: '#a0a0a0',
};

/** Max reference values for nutrition progress bars */
const NUTRITION_MAX: Record<string, number> = {
  calories: 800,
  protein: 60,
  carbs: 100,
  fat: 65,
  fiber: 30,
};

const NUTRITION_UNITS: Record<string, string> = {
  calories: 'kcal',
  protein: 'g',
  carbs: 'g',
  fat: 'g',
  fiber: 'g',
};

const NUTRITION_LABELS: Record<string, string> = {
  calories: 'Calories',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  fiber: 'Fiber',
};

/* ------------------------------------------------------------------ */
/*  Loading Skeleton                                                   */
/* ------------------------------------------------------------------ */

function LoadingSkeleton() {
  return (
    <div style={styles.container} data-testid="results-loading">
      {/* Dish name skeleton */}
      <div style={{ ...styles.skeletonBlock, width: '60%', height: 28, marginBottom: 8 }} />
      <div style={{ ...styles.skeletonBlock, width: '35%', height: 16, marginBottom: 28 }} />

      {/* Ingredients skeleton */}
      <div style={{ ...styles.skeletonBlock, width: '40%', height: 18, marginBottom: 14 }} />
      <div style={styles.ingredientsGrid}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} style={{ ...styles.skeletonBlock, height: 56, borderRadius: 10 }} />
        ))}
      </div>

      {/* Nutrition skeleton */}
      <div style={{ ...styles.skeletonBlock, width: '40%', height: 18, marginTop: 28, marginBottom: 14 }} />
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} style={{ ...styles.skeletonBlock, height: 18, marginBottom: 12 }} />
      ))}

      {/* Health insights skeleton */}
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

function IngredientCard({ ingredient }: { ingredient: Ingredient }) {
  const color = CATEGORY_COLORS[ingredient.category];
  return (
    <div style={styles.ingredientCard} data-testid="ingredient-card">
      <span style={{ ...styles.ingredientDot, background: color }} />
      <span style={styles.ingredientName} data-testid="ingredient-name">
        {ingredient.name}
      </span>
      <span style={styles.ingredientCategory}>{ingredient.category}</span>
      {ingredient.isAllergen && (
        <span style={styles.allergenBadge} data-testid="allergen-badge" role="img" aria-label="allergen">
          ⚠️
        </span>
      )}
    </div>
  );
}

function NutritionBar({ label, value, max, unit }: { label: string; value: number; max: number; unit: string }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div style={styles.nutritionRow} data-testid="nutrition-bar">
      <div style={styles.nutritionLabelRow}>
        <span style={styles.nutritionLabel}>{label}</span>
        <span style={styles.nutritionValue} data-testid="nutrition-value">
          {value}{unit}
        </span>
      </div>
      <div style={styles.barTrack} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div style={{ ...styles.barFill, width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export function ResultsDisplay({ analysis, isLoading, mode }: ResultsDisplayProps) {
  if (isLoading) {
    if (mode === 'people') {
      return <PeopleResultsDisplay analysis={null as unknown as import('../types').PersonAnalysis} isLoading={true} />;
    }
    return <LoadingSkeleton />;
  }

  if (mode === 'people' && isPersonAnalysis(analysis)) {
    return <PeopleResultsDisplay analysis={analysis} isLoading={false} />;
  }

  const dishAnalysis = analysis as DishAnalysis;
  const { nutrition } = dishAnalysis;
  const nutritionKeys = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;

  return (
    <div style={styles.container} data-testid="results-display">
      {/* Dish Name */}
      <section style={styles.section}>
        <h1 style={styles.dishName} data-testid="dish-name">{dishAnalysis.dishName}</h1>
        {!dishAnalysis.matchedFromMenu && (
          <p style={styles.notOnMenu}>Not on tonight's menu — best-effort analysis</p>
        )}
        {dishAnalysis.matchedFromMenu && (
          <p style={styles.confidence}>
            {Math.round(dishAnalysis.confidence * 100)}% match confidence
          </p>
        )}
      </section>

      {/* Health Insights */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Health Insights</h2>
        <ul style={styles.insightsList} data-testid="health-insights">
          {dishAnalysis.healthInsights.map((insight, i) => (
            <li key={i} style={styles.insightItem} data-testid="health-insight">
              <span style={styles.insightBullet} aria-hidden="true">✦</span>
              {insight}
            </li>
          ))}
        </ul>
      </section>

      {/* Ingredients */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Ingredients</h2>
        <div style={styles.ingredientsGrid} data-testid="ingredients-grid">
          {dishAnalysis.ingredients.map((ing, i) => (
            <IngredientCard key={`${ing.name}-${i}`} ingredient={ing} />
          ))}
        </div>
      </section>

      {/* Nutrition */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Nutrition</h2>
        <div style={styles.nutritionContainer} data-testid="nutrition-section">
          {nutritionKeys.map((key) => (
            <NutritionBar
              key={key}
              label={NUTRITION_LABELS[key]}
              value={nutrition[key]}
              max={NUTRITION_MAX[key]}
              unit={NUTRITION_UNITS[key]}
            />
          ))}
        </div>
        {nutrition.highlights.length > 0 && (
          <div style={styles.highlightsRow} data-testid="nutrition-highlights">
            {nutrition.highlights.map((h, i) => (
              <span key={i} style={styles.highlightChip} data-testid="nutrition-highlight">
                {h}
              </span>
            ))}
          </div>
        )}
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

  /* Dish name */
  dishName: {
    margin: 0,
    fontSize: 26,
    fontWeight: 700,
    color: '#f5f0e8',
    letterSpacing: 0.3,
  },
  confidence: {
    margin: '4px 0 0',
    fontSize: 13,
    color: 'rgba(200, 170, 100, 0.8)',
  },
  notOnMenu: {
    margin: '6px 0 0',
    fontSize: 13,
    fontStyle: 'italic',
    color: 'rgba(245, 240, 232, 0.55)',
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

  /* Ingredients grid */
  ingredientsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 10,
  },
  ingredientCard: {
    position: 'relative' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(200, 170, 100, 0.12)',
    borderRadius: 10,
  },
  ingredientDot: {
    display: 'inline-block',
    width: 8,
    height: 8,
    borderRadius: '50%',
    marginBottom: 2,
  },
  ingredientName: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f5f0e8',
  },
  ingredientCategory: {
    fontSize: 11,
    color: 'rgba(245, 240, 232, 0.5)',
    textTransform: 'capitalize' as const,
  },
  allergenBadge: {
    position: 'absolute' as const,
    top: 6,
    right: 8,
    fontSize: 12,
  },

  /* Nutrition bars */
  nutritionContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 12,
  },
  nutritionRow: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  },
  nutritionLabelRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  nutritionLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: 'rgba(245, 240, 232, 0.8)',
  },
  nutritionValue: {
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

  /* Nutrition highlights */
  highlightsRow: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: 8,
    marginTop: 14,
  },
  highlightChip: {
    display: 'inline-block',
    padding: '4px 10px',
    fontSize: 12,
    fontWeight: 500,
    color: 'rgba(200, 170, 100, 0.95)',
    background: 'rgba(200, 170, 100, 0.1)',
    border: '1px solid rgba(200, 170, 100, 0.2)',
    borderRadius: 20,
  },

  /* Health insights */
  insightsList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  insightItem: {
    display: 'flex',
    gap: 8,
    marginBottom: 10,
    fontSize: 14,
    lineHeight: 1.6,
    color: 'rgba(245, 240, 232, 0.85)',
  },
  insightBullet: {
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
