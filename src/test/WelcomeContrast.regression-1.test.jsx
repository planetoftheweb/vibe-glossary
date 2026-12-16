import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import WelcomeScreen from '../components/WelcomeScreen';
import { CATEGORIES } from '../data/categories';
import { BUILD_LITERACY_CLUSTERS } from '../data/buildLiteracy';

const defaultProps = {
  onEnter: vi.fn(),
  onSelectCategory: vi.fn(),
  onSelectBuildTopic: vi.fn(),
  onStartTour: vi.fn(),
};

describe('Welcome helper contrast', () => {
  it('uses theme-independent helper tokens for every count badge and both hints', () => {
    render(createElement(WelcomeScreen, defaultProps));
    const componentBadges = screen.getAllByText(/^\d+ components$/);
    const topicBadges = screen.getAllByText(/^\d+ topics$/);
    expect(componentBadges).toHaveLength(CATEGORIES.length);
    expect(componentBadges).toHaveLength(10);
    expect(topicBadges).toHaveLength(BUILD_LITERACY_CLUSTERS.length);
    const appHint = screen.getByText('Use the top nav to switch sections');
    const footerHint = screen.getByText(/anytime to search components/);
    expect(footerHint.tagName).toBe('P');

    for (const element of [...componentBadges, ...topicBadges, appHint, footerHint]) {
      expect(element).not.toHaveClass('text-zinc-600');
      expect(element).not.toHaveClass('text-zinc-500');
      expect([...element.classList].some(token => /^(?:text-zinc-[234]00|text-white)$/.test(token))).toBe(true);
      expect(element.className).not.toMatch(/dark:text-/);
    }
    expect(footerHint.querySelector('kbd')).toHaveClass('text-zinc-400', 'bg-zinc-800');
  });
});
