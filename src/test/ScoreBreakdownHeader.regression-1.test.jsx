import { fireEvent, render, screen } from '@testing-library/react';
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

  it('anchors the mobile share popover to the actions row and caps it within that row', () => {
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

    const share = screen.getByRole('button', { name: 'Share score' });
    const wrapper = share.closest('[data-tour="share-score"]');
    const actions = screen.getByRole('button', { name: 'Class proof' }).parentElement;
    expect(actions).toHaveClass('relative', 'w-full');
    expect(wrapper).toHaveClass('[&>div]:static', '[&_[role=dialog]]:max-w-full');
    expect(wrapper).toHaveClass('sm:[&>div]:relative', 'sm:[&_[role=dialog]]:max-w-none');

    fireEvent.click(share);
    const popover = screen.getByRole('dialog', { name: 'Share your achievement' });
    expect(wrapper).toContainElement(popover);
    expect(popover).toHaveClass('absolute', 'right-0');
    expect(screen.getByRole('textbox', { name: 'Share message' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Share to X', exact: true })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Share to LinkedIn', exact: true })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close share menu' }));
    expect(screen.queryByRole('dialog', { name: 'Share your achievement' })).not.toBeInTheDocument();
  });
});
