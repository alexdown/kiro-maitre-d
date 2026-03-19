import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WelcomeScreen } from './WelcomeScreen';

describe('WelcomeScreen', () => {
  it('renders the welcome screen container (Req 1.4)', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    expect(screen.getByTestId('welcome-screen')).toBeInTheDocument();
  });

  it('displays a welcome animation element (Req 1.4)', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    const animation = screen.getByTestId('welcome-animation');
    expect(animation).toBeInTheDocument();
    expect(animation).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders the entrance animation on the container', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    const container = screen.getByTestId('welcome-screen');
    expect(container.style.animation).toContain('welcomeFadeIn');
  });

  it('displays a clear call-to-action button (Req 1.4)', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    const button = screen.getByTestId('start-camera-button');
    expect(button).toBeInTheDocument();
    expect(button).toHaveTextContent(/start camera/i);
  });

  it('calls onStartCamera when the CTA button is clicked', () => {
    const onStartCamera = vi.fn();
    render(<WelcomeScreen onStartCamera={onStartCamera} mode="food" onModeChange={() => {}} />);

    fireEvent.click(screen.getByTestId('start-camera-button'));
    expect(onStartCamera).toHaveBeenCalledTimes(1);
  });

  it('renders title and subtitle text', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    expect(screen.getByText("Kiro Maitre D'")).toBeInTheDocument();
    expect(screen.getByText(/snap a photo/i)).toBeInTheDocument();
  });

  it('uses dark background theme (Req 5.2)', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    const container = screen.getByTestId('welcome-screen');
    // jsdom normalizes hex to rgb
    expect(container.style.background).toContain('linear-gradient');
    expect(container.style.background).toContain('rgb(13, 13, 13)');
  });

  it('CTA button has type="button" for accessibility', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    const button = screen.getByTestId('start-camera-button');
    expect(button).toHaveAttribute('type', 'button');
  });

  /* ------------------------------------------------------------------ */
  /*  Mode Toggle Tests                                                  */
  /* ------------------------------------------------------------------ */

  it('renders the mode toggle', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    expect(screen.getByTestId('mode-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('mode-toggle-food')).toBeInTheDocument();
    expect(screen.getByTestId('mode-toggle-people')).toBeInTheDocument();
  });

  it('calls onModeChange with "people" when People Mode is clicked', () => {
    const onModeChange = vi.fn();
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={onModeChange} />);

    fireEvent.click(screen.getByTestId('mode-toggle-people'));
    expect(onModeChange).toHaveBeenCalledWith('people');
  });

  it('calls onModeChange with "food" when Food Mode is clicked', () => {
    const onModeChange = vi.fn();
    render(<WelcomeScreen onStartCamera={() => {}} mode="people" onModeChange={onModeChange} />);

    fireEvent.click(screen.getByTestId('mode-toggle-food'));
    expect(onModeChange).toHaveBeenCalledWith('food');
  });

  it('shows food subtitle in food mode', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="food" onModeChange={() => {}} />);
    expect(screen.getByTestId('welcome-subtitle')).toHaveTextContent(
      'Snap a photo of your dish and let AI reveal its secrets'
    );
  });

  it('shows people subtitle in people mode', () => {
    render(<WelcomeScreen onStartCamera={() => {}} mode="people" onModeChange={() => {}} />);
    expect(screen.getByTestId('welcome-subtitle')).toHaveTextContent(
      'Take a photo of someone and let AI judge their hairstyle'
    );
  });
});
