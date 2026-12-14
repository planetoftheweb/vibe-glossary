import { fireEvent, render, screen } from '@testing-library/react';
import ScoreBreakdownModal from '../components/learn/ScoreBreakdownModal';
import { levelFor } from '../lib/scoring';

describe('#152 VibeScore header on narrow screens', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([1, 250, 1250])('keeps whole title words and first-row Close separate from actions for score %i', (total) => {
    const breakdown = { total, visited: total, used: 0, passed: 0, mastered: 0, retained: 0, pathBonus: 0 };
    render(
      <ScoreBreakdownModal
        isOpen
        onClose={() => {}}
        onOpenProof={() => {}}
        score={{ total, glossary: breakdown, build: { ...breakdown, total: 0, visited: 0 } }}
        level={levelFor(total)}
      />
    );

    const heading = screen.getByRole('heading', { name: `VibeScore: ${total}` });
    const proof = screen.getByRole('button', { name: total >= 250 ? 'Get class proof link' : 'Class proof' });
    const share = screen.getByRole('button', { name: 'Share score' });
    const close = screen.getByRole('button', { name: 'Close score breakdown' });
    const actions = proof.parentElement;
    const header = actions.parentElement;

    expect(header).toHaveClass('flex-wrap');
    expect(header).toContainElement(heading);
    expect(close.parentElement).toBe(header);
    expect(actions).toHaveClass('w-full', 'flex-wrap', 'md:w-auto', 'md:order-1');
    expect(actions).not.toHaveClass('sm:w-auto');
    expect(actions).not.toHaveClass('sm:order-1');
    expect(actions).toContainElement(share);
    expect(actions).not.toContainElement(close);
    expect(close).toHaveClass('ml-auto', 'shrink-0', 'min-w-[44px]', 'md:order-2');
    expect(close).not.toHaveClass('sm:order-2');
    const titleGroup = heading.parentElement.parentElement;
    expect(titleGroup).toHaveClass('gap-2', 'md:gap-3', 'md:min-w-72');
    expect(titleGroup).not.toHaveClass('gap-3');
    for (const text of [heading, heading.nextElementSibling]) {
      expect(text).toHaveClass('break-normal');
      expect(text).not.toHaveClass('break-words');
      expect(text).not.toHaveClass('break-all');
      expect(text).not.toHaveClass('truncate');
      expect(text).not.toHaveClass('whitespace-nowrap');
    }
    for (const control of [proof, share, close]) {
      expect(control).toHaveClass('min-h-[44px]');
    }
    expect(proof).toHaveAttribute('data-tour', 'class-proof');
    expect(share.closest('[data-tour]')).toHaveAttribute('data-tour', 'share-score');
  });

  it('bounds the share menu to the card with scrolling when the class goal is met', () => {
    vi.stubGlobal('navigator', { share: vi.fn() });
    const breakdown = { total: 200, visited: 200, used: 0, passed: 0, mastered: 0, retained: 0, pathBonus: 0 };
    render(
      <ScoreBreakdownModal
        isOpen
        onClose={() => {}}
        onOpenProof={() => {}}
        score={{ total: 200, glossary: breakdown, build: { ...breakdown, total: 0, visited: 0 } }}
        level={levelFor(200)}
      />
    );

    const share = screen.getByRole('button', { name: 'Share score' });
    const wrapper = share.closest('[data-tour="share-score"]');
    const actions = screen.getByRole('button', { name: 'Get class proof link' }).parentElement;
    const card = actions.parentElement.parentElement;
    expect(card).toHaveClass('relative', 'overflow-hidden');
    expect(actions).not.toHaveClass('relative');
    expect(wrapper).toHaveClass(
      '[&>div]:static', '[&_[role=dialog]]:inset-x-4', '[&_[role=dialog]]:top-4',
      '[&_[role=dialog]]:mt-0', '[&_[role=dialog]]:ml-auto',
      '[&_[role=dialog]]:w-auto', '[&_[role=dialog]]:max-w-[22rem]',
      '[&_[role=dialog]]:max-h-[calc(100%_-_2rem)]', '[&_[role=dialog]]:overflow-y-auto',
    );

    fireEvent.click(share);
    const popover = screen.getByRole('dialog', { name: 'Share your achievement' });
    expect(wrapper).toContainElement(popover);
    expect(popover).toHaveClass('absolute', 'right-0');
    expect(screen.getByRole('button', { name: 'Copy text + link' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open device share menu' })).toBeVisible();
    expect(navigator.share).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Share message' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Share to X', exact: true })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Share to LinkedIn', exact: true })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close share menu' }));
    expect(screen.queryByRole('dialog', { name: 'Share your achievement' })).not.toBeInTheDocument();
  });
});
