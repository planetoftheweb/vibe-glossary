import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import TopNav from '../components/layout/TopNav';
import { CATEGORIES, CATEGORY_COLORS } from '../data/categories';

const props = () => ({
  darkMode: true,
  setDarkMode: vi.fn(),
  learnMode: false,
  toggleLearnMode: vi.fn(),
  learningProgress: { count: 0, total: 5, checkpointReady: false },
  activeItem: 'tooltip',
  setActiveItem: vi.fn(),
  activeBuildTopic: 'mvp',
  setActiveBuildTopic: vi.fn(),
  categories: CATEGORIES,
  activeCatColors: CATEGORY_COLORS.overlays,
  siteSection: 'glossary',
  setSiteSection: vi.fn(),
  onGetStarted: vi.fn(),
  searchInputRef: createRef(),
  explore: {
    progress: { visited: 0, copied: 0, total: 99, percent: 0, mastered: 0, masteredPercent: 0 },
    buildProgress: { visited: 0, copied: 0, total: 40, percent: 0, mastered: 0, masteredPercent: 0 },
    visited: new Set(), copied: new Set(), mastered: new Set(), badges: new Set(),
    resetProgress: vi.fn(), score: { total: 0 }, level: { name: 'Lurker' },
  },
  onOpenCheatSheet: vi.fn(),
  onOpenGlossaryIndex: vi.fn(),
  onOpenBuildIndex: vi.fn(),
  onOpenScoreBreakdown: vi.fn(),
  onStartTour: vi.fn(),
  authState: { user: null, authReady: true, busy: false, error: null, clearError: vi.fn() },
});

afterEach(() => vi.unstubAllGlobals());

const input = () => screen.getAllByLabelText('Search components and build topics')[0];
const trigger = (mobile = false) => screen.getByRole('button', { name: mobile ? 'Search' : 'Search (⌘K)', exact: true });
const closed = () => expect(screen.queryAllByLabelText('Search components and build topics')).toHaveLength(0);

async function setup(mobile = false) {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: !mobile })));
  const user = userEvent.setup();
  const values = props();
  render(<TopNav {...values} />);
  await user.click(trigger(mobile));
  return { user, values };
}

describe('search close focus (#156)', () => {
  it.each([false, true])('Escape restores the current breakpoint trigger (mobile=%s)', async (mobile) => {
    const { user } = await setup(mobile);
    await user.type(input(), 'table');
    await user.keyboard('{Escape}');
    closed();
    await waitFor(() => expect(trigger(mobile)).toHaveFocus());
  });

  it.each(['Control', 'Meta'])('%s+K then Escape restores Search', async (modifier) => {
    const user = userEvent.setup();
    render(<TopNav {...props()} />);
    await user.keyboard(`{${modifier}>}k{/${modifier}}`);
    await user.type(input(), 'table');
    await user.keyboard('{Escape}');
    closed();
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it('Escape from a result restores Search', async () => {
    const { user } = await setup();
    await user.type(input(), 'table');
    const result = screen.getAllByRole('button', { name: /Table \/ Data Grid/i })[0];
    result.focus();
    expect(result).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it.each([false, true])('Close search restores the visible trigger (mobile=%s)', async (mobile) => {
    const { user } = await setup(mobile);
    await user.click(screen.getAllByRole('button', { name: 'Close search' })[mobile ? 1 : 0]);
    closed();
    await waitFor(() => expect(trigger(mobile)).toHaveFocus());
  });

  it.each(['mousedown', 'touchstart'])('outside %s closes without restoring focus', async (event) => {
    const { user } = await setup();
    await user.type(input(), 'table');
    fireEvent(document.body, new Event(event, { bubbles: true }));
    closed();
    expect(trigger()).not.toHaveFocus();
    expect(trigger(true)).not.toHaveFocus();
  });

  it('selection closes without restoring focus', async () => {
    const { user, values } = await setup();
    await user.type(input(), 'table');
    await user.click(screen.getAllByRole('button', { name: /Table \/ Data Grid/i })[0]);
    expect(values.setActiveItem).toHaveBeenCalledWith('table');
    closed();
    expect(trigger()).not.toHaveFocus();
    expect(trigger(true)).not.toHaveFocus();
  });

  it('Escape after keyboard focus leaves Search preserves the current control', async () => {
    const { user } = await setup();
    const control = document.createElement('button');
    document.body.append(control);
    control.focus();
    await user.keyboard('{Escape}');
    closed();
    expect(control).toHaveFocus();
    control.remove();
  });

  it.each(['aria-modal', 'backdrop'])('Escape belongs to an open %s modal', async (kind) => {
    const { user } = await setup();
    const modal = document.createElement('div');
    modal.style.position = 'fixed';
    if (kind === 'aria-modal') modal.setAttribute('aria-modal', 'true');
    if (kind === 'backdrop') modal.className = 'fixed inset-0 backdrop-blur-sm';
    document.body.append(modal);
    await user.keyboard('{Escape}');
    expect(input()).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute('aria-label', 'Search components and build topics');
    modal.remove();
  });

  it.each(['decoration', 'hidden dialog', 'inline modal', 'nonmodal dialog'])('ignores a %s when closing Search', async (kind) => {
    const { user } = await setup();
    const layer = document.createElement('div');
    if (kind === 'decoration') layer.className = 'fixed inset-0 pointer-events-none';
    else {
      layer.setAttribute('role', 'dialog');
      if (kind === 'hidden dialog') layer.hidden = true;
      else layer.setAttribute('aria-modal', kind === 'inline modal' ? 'true' : 'false');
    }
    document.body.append(layer);
    await user.keyboard('{Escape}');
    closed();
    expect(trigger()).toHaveFocus();
    layer.remove();
  });

  it('preserves focus ownership when a dropdown handler unmounts its focused item', async () => {
    const { user } = await setup();
    const item = document.createElement('button');
    document.body.append(item);
    item.focus();
    const closeDropdown = (event) => {
      if (event.key === 'Escape') item.remove();
    };
    document.addEventListener('keydown', closeDropdown);
    try {
      await user.keyboard('{Escape}');
      closed();
      expect(trigger()).not.toHaveFocus();
      expect(trigger(true)).not.toHaveFocus();
    } finally {
      document.removeEventListener('keydown', closeDropdown);
      item.remove();
    }
  });

  it('respects an Escape event already handled by another layer', async () => {
    await setup();
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    event.preventDefault();
    fireEvent(input(), event);
    expect(input()).toBeInTheDocument();
  });

  it('Escape with Search closed leaves focus alone', async () => {
    const user = userEvent.setup();
    render(<TopNav {...props()} />);
    const logo = screen.getByRole('button', { name: 'VibeGlossary, welcome screen' });
    logo.focus();
    await user.keyboard('{Escape}');
    expect(logo).toHaveFocus();
  });
});
