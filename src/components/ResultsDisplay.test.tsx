import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResultsDisplay } from './ResultsDisplay';
import type { DishAnalysis, PersonAnalysis } from '../types';

function makeAnalysis(overrides: Partial<DishAnalysis> = {}): DishAnalysis {
  return {
    dishName: 'Pho Bo',
    matchedFromMenu: true,
    confidence: 0.95,
    ingredients: [
      { name: 'Rice noodles', category: 'grain', isAllergen: false },
      { name: 'Beef brisket', category: 'protein', isAllergen: false },
      { name: 'Fish sauce', category: 'sauce', isAllergen: true },
    ],
    nutrition: {
      calories: 420,
      protein: 28,
      carbs: 52,
      fat: 9,
      fiber: 2,
      highlights: ['High in protein', 'Low in fat'],
    },
    healthInsights: [
      'Bone broth provides collagen and minerals',
      'Fresh herbs add antioxidants',
    ],
    summary: 'A classic Vietnamese beef noodle soup.',
    ...overrides,
  };
}

function makePersonAnalysis(overrides: Partial<PersonAnalysis> = {}): PersonAnalysis {
  return {
    personDescription: 'A confident professional',
    hairstyleVerdict: 'Bold and unapologetic',
    hairstyleRating: 8,
    hairstyleDetails: {
      style: 'undercut',
      color: 'dark brown',
      length: 'medium',
      texture: 'wavy',
      notableFeatures: ['fade', 'highlights'],
    },
    styleCommentary: [
      'The undercut is well-maintained',
      'Highlights add dimension',
    ],
    summary: 'A bold undercut with great texture.',
    ...overrides,
  };
}

describe('ResultsDisplay', () => {
  it('shows loading skeleton when isLoading is true', () => {
    const analysis = makeAnalysis();
    render(<ResultsDisplay analysis={analysis} isLoading={true} />);

    expect(screen.getByTestId('results-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('results-display')).not.toBeInTheDocument();
  });

  it('renders dish name (Req 5.1)', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    expect(screen.getByTestId('dish-name')).toHaveTextContent('Pho Bo');
  });

  it('renders all ingredient names (Req 5.1)', () => {
    const analysis = makeAnalysis();
    render(<ResultsDisplay analysis={analysis} isLoading={false} />);

    const names = screen.getAllByTestId('ingredient-name');
    expect(names).toHaveLength(3);
    expect(names[0]).toHaveTextContent('Rice noodles');
    expect(names[1]).toHaveTextContent('Beef brisket');
    expect(names[2]).toHaveTextContent('Fish sauce');
  });

  it('shows allergen badge for allergen ingredients', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    const badges = screen.getAllByTestId('allergen-badge');
    expect(badges).toHaveLength(1);
  });

  it('renders nutrition progress bars for all macro values (Req 5.4)', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    const bars = screen.getAllByTestId('nutrition-bar');
    expect(bars).toHaveLength(5); // calories, protein, carbs, fat, fiber

    const values = screen.getAllByTestId('nutrition-value');
    expect(values[0]).toHaveTextContent('420kcal');
    expect(values[1]).toHaveTextContent('28g');
    expect(values[2]).toHaveTextContent('52g');
    expect(values[3]).toHaveTextContent('9g');
    expect(values[4]).toHaveTextContent('2g');
  });

  it('renders nutrition highlights', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    const highlights = screen.getAllByTestId('nutrition-highlight');
    expect(highlights).toHaveLength(2);
    expect(highlights[0]).toHaveTextContent('High in protein');
    expect(highlights[1]).toHaveTextContent('Low in fat');
  });

  it('renders all health insights (Req 5.1)', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    const insights = screen.getAllByTestId('health-insight');
    expect(insights).toHaveLength(2);
    expect(insights[0]).toHaveTextContent('Bone broth provides collagen and minerals');
    expect(insights[1]).toHaveTextContent('Fresh herbs add antioxidants');
  });

  it('shows not-on-menu message when matchedFromMenu is false', () => {
    const analysis = makeAnalysis({ matchedFromMenu: false });
    render(<ResultsDisplay analysis={analysis} isLoading={false} />);

    expect(screen.getByText(/not on tonight's menu/i)).toBeInTheDocument();
  });

  it('shows confidence percentage when matched from menu', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    expect(screen.getByText('95% match confidence')).toBeInTheDocument();
  });

  it('renders progress bars with correct aria attributes (Req 5.4)', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    const progressBars = screen.getAllByRole('progressbar');
    expect(progressBars).toHaveLength(5);

    // Check calories bar
    expect(progressBars[0]).toHaveAttribute('aria-valuenow', '420');
    expect(progressBars[0]).toHaveAttribute('aria-valuemin', '0');
    expect(progressBars[0]).toHaveAttribute('aria-valuemax', '800');
  });

  it('renders full content without clipping — container has overflow auto (Req 5.5)', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} />);

    const container = screen.getByTestId('results-display');
    expect(container.style.overflowY).toBe('auto');
  });

  it('handles empty highlights gracefully', () => {
    const analysis = makeAnalysis({
      nutrition: {
        calories: 300, protein: 20, carbs: 40, fat: 10, fiber: 5,
        highlights: [],
      },
    });
    render(<ResultsDisplay analysis={analysis} isLoading={false} />);

    expect(screen.queryByTestId('nutrition-highlights')).not.toBeInTheDocument();
  });

  /* ------------------------------------------------------------------ */
  /*  People Mode Tests                                                  */
  /* ------------------------------------------------------------------ */

  it('shows people loading skeleton when mode is people and isLoading', () => {
    const analysis = makePersonAnalysis();
    render(<ResultsDisplay analysis={analysis} isLoading={true} mode="people" />);

    expect(screen.getByTestId('people-results-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('results-loading')).not.toBeInTheDocument();
  });

  it('renders person description in people mode', () => {
    render(<ResultsDisplay analysis={makePersonAnalysis()} isLoading={false} mode="people" />);

    expect(screen.getByTestId('person-description')).toHaveTextContent('A confident professional');
  });

  it('renders hairstyle verdict in people mode', () => {
    render(<ResultsDisplay analysis={makePersonAnalysis()} isLoading={false} mode="people" />);

    expect(screen.getByTestId('hairstyle-verdict')).toHaveTextContent('Bold and unapologetic');
  });

  it('renders hairstyle rating in people mode', () => {
    render(<ResultsDisplay analysis={makePersonAnalysis()} isLoading={false} mode="people" />);

    expect(screen.getByTestId('rating-value')).toHaveTextContent('8/10');
  });

  it('renders hairstyle details in people mode', () => {
    render(<ResultsDisplay analysis={makePersonAnalysis()} isLoading={false} mode="people" />);

    const cards = screen.getAllByTestId('detail-card');
    expect(cards).toHaveLength(4);
  });

  it('renders notable features in people mode', () => {
    render(<ResultsDisplay analysis={makePersonAnalysis()} isLoading={false} mode="people" />);

    const features = screen.getAllByTestId('notable-feature');
    expect(features).toHaveLength(2);
    expect(features[0]).toHaveTextContent('fade');
    expect(features[1]).toHaveTextContent('highlights');
  });

  it('renders style commentary in people mode', () => {
    render(<ResultsDisplay analysis={makePersonAnalysis()} isLoading={false} mode="people" />);

    const comments = screen.getAllByTestId('style-comment');
    expect(comments).toHaveLength(2);
    expect(comments[0]).toHaveTextContent('The undercut is well-maintained');
    expect(comments[1]).toHaveTextContent('Highlights add dimension');
  });

  it('renders food mode by default even with PersonAnalysis when mode is food', () => {
    render(<ResultsDisplay analysis={makeAnalysis()} isLoading={false} mode="food" />);

    expect(screen.getByTestId('results-display')).toBeInTheDocument();
    expect(screen.queryByTestId('people-results-display')).not.toBeInTheDocument();
  });

  it('renders rating progress bar with correct aria attributes in people mode', () => {
    render(<ResultsDisplay analysis={makePersonAnalysis()} isLoading={false} mode="people" />);

    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveAttribute('aria-valuenow', '8');
    expect(progressBar).toHaveAttribute('aria-valuemin', '0');
    expect(progressBar).toHaveAttribute('aria-valuemax', '10');
  });
});
