import { render, screen } from '@testing-library/react';
import ScoreBreakdownModal from '../components/learn/ScoreBreakdownModal';
import { levelFor } from '../lib/scoring';

describe('#152 VibeScore header on narrow screens', () => {
  it('wraps actions separately from the readable title and first-row Close', () => {
    const breakdown = { total: 1, visited: 1, used: 0, passed: 0, mastered: 0, retained: 0, pathBonus: 0 };
    render(
      <ScoreBreakdownModal
        isOpen
        onClose={() => {}}
        onOpenProof={() => {}}
        score={{ total: 1, glossary: breakdown, build: { ...breakdown, total: 0, visited: 0 } }}
        level={levelFor(1)}
      />
    );

    const heading = screen.getByRole('heading', { name: 'VibeScore: 1' });
    const proof = screen.getByRole('button', { name: 'Class proof' });
    const share = screen.getByRole('button', { name: 'Share score' });
    const close = screen.getByRole('button', { name: 'Close score breakdown' });
    const actions = proof.parentElement;
    const header = actions.parentElement;

    expect(header).toHaveClass('flex-wrap');
    expect(header).toContainElement(heading);
    expect(close.parentElement).toBe(header);
    expect(actions).toHaveClass('w-full', 'flex-wrap', 'sm:w-auto');
    expect(actions).toContainElement(share);
    expect(actions).not.toContainElement(close);
    expect(close).toHaveClass('ml-auto', 'shrink-0', 'min-w-[44px]');
    expect(heading).toHaveClass('break-words');
    expect(heading.nextElementSibling).toHaveClass('break-words');
    for (const text of [heading, heading.nextElementSibling]) {
      expect(text).not.toHaveClass('truncate');
      expect(text).not.toHaveClass('whitespace-nowrap');
    }
    for (const control of [proof, share, close]) {
      expect(control).toHaveClass('min-h-[44px]');
    }
    expect(proof).toHaveAttribute('data-tour', 'class-proof');
    expect(share.closest('[data-tour]')).toHaveAttribute('data-tour', 'share-score');
  });
});
