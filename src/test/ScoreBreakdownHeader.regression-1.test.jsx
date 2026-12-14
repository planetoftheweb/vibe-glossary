import { act, fireEvent, render, screen } from '@testing-library/react';
import ScoreBreakdownModal from '../components/learn/ScoreBreakdownModal';
import { levelFor } from '../lib/scoring';

describe('#152 VibeScore header on narrow screens', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([1, 250, 1250].flatMap(total => [false, true].map(wide => [total, wide])))(
    'keeps whole title words and DOM control order for score %i with desktop header %s', (total, wide) => {
    let changeBreakpoint;
    const media = { matches: wide, addEventListener: vi.fn((event, callback) => { changeBreakpoint = callback; }), removeEventListener: vi.fn() };
    vi.stubGlobal('matchMedia', vi.fn(() => media));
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
    expect(wide ? actions.nextElementSibling : close.nextElementSibling).toBe(wide ? close : actions);
    expect(actions).toHaveClass('w-full', 'flex-wrap', 'md:w-auto');
    expect(actions).not.toHaveClass('sm:w-auto');
    expect(actions).not.toHaveClass('sm:order-1');
    expect(actions).toContainElement(share);
    expect(actions).not.toContainElement(close);
    expect(close).toHaveClass('ml-auto', 'shrink-0', 'min-w-[44px]');
    expect(close.className).not.toMatch(/order-/);
    expect(actions.className).not.toMatch(/order-/);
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

    close.focus();
    media.matches = !wide;
    act(() => changeBreakpoint());
    const movedClose = screen.getByRole('button', { name: 'Close score breakdown' });
    expect(movedClose).toBe(close);
    expect(movedClose).toHaveFocus();
    expect(screen.getAllByRole('button', { name: 'Close score breakdown' })).toHaveLength(1);
    expect(wide ? movedClose.nextElementSibling : actions.nextElementSibling).toBe(wide ? actions : movedClose);

    share.focus();
    media.matches = wide;
    act(() => changeBreakpoint());
    expect(screen.getByRole('button', { name: 'Share score' })).toBe(share);
    expect(share).toHaveFocus();

    fireEvent.click(share);
    const message = screen.getByRole('textbox', { name: 'Share message' });
    fireEvent.change(message, { target: { value: 'My edited score message' } });
    message.focus();
    media.matches = !wide;
    act(() => changeBreakpoint());
    expect(screen.getByRole('textbox', { name: 'Share message' })).toBe(message);
    expect(message).toHaveValue('My edited score message');
    expect(message).toHaveFocus();
  });

  it.each(['legacy', 'missing', 'throws'])(
    'mounts safely with %s media query listeners even while closed', (api) => {
      let changeBreakpoint;
      const media = {
        matches: false,
        ...(api === 'legacy' ? {
          addListener: vi.fn(callback => { changeBreakpoint = callback; }),
          removeListener: vi.fn(),
        } : api === 'throws' ? {
          addEventListener: vi.fn(() => { throw new Error('Unsupported listener'); }),
        } : {}),
      };
      vi.stubGlobal('matchMedia', vi.fn(() => media));
      const breakdown = { total: 250, visited: 250, used: 0, passed: 0, mastered: 0, retained: 0, pathBonus: 0 };
      const props = {
        onClose: vi.fn(), onOpenProof: vi.fn(),
        score: { total: 250, glossary: breakdown, build: { ...breakdown, total: 0, visited: 0 } },
        level: levelFor(250),
      };
      const { rerender, unmount } = render(<ScoreBreakdownModal {...props} isOpen={false} />);
      expect(screen.queryByRole('heading', { name: /VibeScore:/ })).not.toBeInTheDocument();
      rerender(<ScoreBreakdownModal {...props} isOpen />);
      const close = screen.getByRole('button', { name: 'Close score breakdown' });
      const actions = screen.getByRole('button', { name: 'Get class proof link' }).parentElement;
      expect(close.nextElementSibling).toBe(actions);
      if (api === 'legacy') {
        close.focus();
        media.matches = true;
        act(() => changeBreakpoint());
        expect(actions.nextElementSibling).toBe(close);
        expect(close).toHaveFocus();
      }
      unmount();
      if (api === 'legacy') expect(media.removeListener).toHaveBeenCalledWith(changeBreakpoint);
    }
  );

  it('bounds the share menu to the card with scrolling when the class goal is met', () => {
    vi.stubGlobal('navigator', { share: vi.fn() });
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(180);
    let resizeHeader;
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback) { resizeHeader = callback; }
      observe = vi.fn();
      disconnect = disconnect;
    });
    const breakdown = { total: 200, visited: 200, used: 0, passed: 0, mastered: 0, retained: 0, pathBonus: 0 };
    const { unmount } = render(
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
      '[&>div]:static', '[&_[role=dialog]]:inset-x-4', '[&_[role=dialog]]:top-[calc(var(--score-header-height)_+_0.5rem)]',
      '[&_[role=dialog]]:mt-0', '[&_[role=dialog]]:ml-auto',
      '[&_[role=dialog]]:w-auto', '[&_[role=dialog]]:max-w-[22rem]',
      '[&_[role=dialog]]:max-h-[calc(100%_-_var(--score-header-height)_-_1.5rem)]', '[&_[role=dialog]]:overflow-y-auto',
    );

    expect(card.style.getPropertyValue('--score-header-height')).toBe('180px');
    height.mockReturnValue(240);
    resizeHeader();
    expect(card.style.getPropertyValue('--score-header-height')).toBe('240px');
    height.mockReturnValue(200);
    fireEvent(window, new Event('resize'));
    expect(card.style.getPropertyValue('--score-header-height')).toBe('200px');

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
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
