import { useState, useRef, useEffect, useCallback, cloneElement } from 'react';
import ProgressRing from '../ui/ProgressRing';
import HoverTip from '../ui/HoverTip';
import { useKeepPanelOnScreen, useKeepTipOnScreen } from '../../hooks/useKeepOnScreen';
import {
  Search, ChevronDown, ChevronRight, X, Home,
  Menu as MenuIcon, Trophy, GraduationCap,
  Keyboard, Check, Eye, Copy, LifeBuoy, BookOpen, List, BookText,
  Compass, Lightbulb, Wrench, FileText, Database, KeyRound, Palette, Bot,
} from 'lucide-react';
import { CATEGORY_COLORS } from '../../data/categories';
import VibeScorePill from '../learn/VibeScorePill';
import ScoreStoragePrompt from '../learn/ScoreStoragePrompt';
import { CLASS_BAR_POINTS } from '../../lib/proof';
import UserMenu from './UserMenu';
import WhatsNewMenu, { WhatsNewMenuSection } from './WhatsNewMenu';
import {
  getBuildClusterColors,
  BUILD_LITERACY_CLUSTERS,
  getBuildTopic,
  getBuildCluster,
} from '../../data/buildLiteracy';

// Lucide icon per Build Literacy cluster, kept in the nav so the data file
// stays plain JSON-shaped.
const BUILD_CLUSTER_ICONS = {
  'web-foundations': <Compass size={20} />,
  'design-language': <Palette size={20} />,
  product: <Lightbulb size={20} />,
  engineering: <Wrench size={20} />,
  'spec-driven': <FileText size={20} />,
  data: <Database size={20} />,
  auth: <KeyRound size={20} />,
  'ai-literacy': <Bot size={20} />,
};

export const SCORE_STORAGE_PROMPT_AFTER_VIEWS = 7;
export const SCORE_STORAGE_PROMPT_SNOOZE_KEY = 'vg-score-storage-prompt-snoozed-at';
const SCORE_STORAGE_PROMPT_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

// ─────────────────────────────────────────────────────────────────────────────
// Generic popover, used by all three dropdowns (category, component, menu)
// ─────────────────────────────────────────────────────────────────────────────
function Popover({ children, isOpen, onClose, align = 'left', width = 260 }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div
      ref={ref}
      className={`absolute top-full mt-2 ${align === 'right' ? 'right-0' : 'left-0'} bg-white dark:bg-zinc-800 border-2 border-zinc-300 dark:border-zinc-700 ring-1 ring-black/5 dark:ring-white/10 rounded-xl shadow-2xl z-50 py-1.5 animate-fade-in max-h-[75vh] overflow-y-auto`}
      style={{ minWidth: width }}
    >
      {children}
    </div>
  );
}

// Tooltip for nav pills when the label is icon-only. Renders below the trigger
// (same anchor as dropdowns) so it stays inside the header and readable.
// When inline label is hidden, tooltip shows on hover. hideFrom must match labelFrom on the pill.
const LABEL_FROM = {
  lg: { label: 'hidden lg:inline-block', tooltipHide: 'lg:hidden' },
  xl: { label: 'hidden xl:inline-block', tooltipHide: 'xl:hidden' },
  // #87: cluster / category names wait for 2xl so the topic title never collides.
  '2xl': { label: 'hidden 2xl:inline-block', tooltipHide: '2xl:hidden' },
};

const HEADER_TITLE_MAX = 24;

function NavPillTooltip({ text, align = 'left', hideFrom, hidden }) {
  const tipRef = useRef(null);
  const show = !!text && !hidden;
  // #137: keep the tip inside the viewport wherever its pill sits in the row.
  useKeepTipOnScreen(tipRef, show);
  if (!show) return null;
  const alignClass = align === 'right' ? 'right-0 left-auto' : 'left-1/2 -translate-x-1/2';
  const hideClass = hideFrom ? LABEL_FROM[hideFrom]?.tooltipHide : '';
  return (
    <span
      ref={tipRef}
      role="tooltip"
      className={`pointer-events-none absolute top-full mt-1.5 z-[60] ${alignClass} w-max max-w-[min(20rem,calc(100vw-2rem))] whitespace-normal px-3 py-2 rounded-lg text-base font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border-2 border-zinc-300 dark:border-zinc-700 ring-1 ring-black/5 dark:ring-white/10 shadow-2xl opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity ${hideClass}`}
    >
      {text}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Phone breadcrumb row. Sits under the header with the same chrome and tint, and
// above the panes so its dropdowns overlay the content.
// ─────────────────────────────────────────────────────────────────────────────
function MobileCrumbsShell({ gradient, children }) {
  return (
    <div className="relative z-[45] md:hidden shrink-0 bg-white dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute inset-0 bg-gradient-to-r ${gradient} opacity-[0.10] dark:opacity-[0.18]`} />
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// A clean pill button that opens a dropdown
// ─────────────────────────────────────────────────────────────────────────────
function PillDropdown({
  icon, label, isOpen, onToggle, onClose, children, width, align, iconOnly, ariaLabel,
  // Show the inline label from lg so a real word (Easing) is visible at 1024+.
  // Icon-only pills ignore this.
  labelFrom = 'lg',
  // DESIGN.md Layout: titles and tags wrap. Do not clip to half a word.
  // min-w-0 stops the pill before the search chip (#47);
  // 5.5rem keeps short labels like Easing from collapsing. max-w wraps
  // multi-word titles at spaces so the left cluster cannot cover What's New / VibeScore.
  labelMaxClass = 'min-w-0 max-w-full',
  // #87: 'clamp' drops a long topic title (over HEADER_TITLE_MAX characters)
  // from the header, since the page H1 already shows it, and keeps the full
  // title in the hover / focus tip. Short titles (Easing, Modal / Dialog) stay.
  labelFit,
  // #133: extra classes for the wrapper, so a pill can flex (flex-1 min-w-0).
  className = '',
}) {
  const wrapRef = useRef(null);
  const panelRef = useRef(null);
  useKeepPanelOnScreen(panelRef, isOpen);
  const labelBp = iconOnly ? null : (LABEL_FROM[labelFrom] || LABEL_FROM.xl);
  const dropLabel = labelFit === 'clamp' && typeof label === 'string' && label.length > HEADER_TITLE_MAX;
  // Tooltip text: use label if provided, otherwise fall back to ariaLabel.
  const tooltipText = label || ariaLabel;

  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) onClose();
    };
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  return (
    <div ref={wrapRef} className={`relative ${iconOnly ? 'min-w-0' : 'min-w-0 max-w-full'} ${className}`.trim()}>
      <button
        onClick={onToggle}
        aria-label={ariaLabel || label}
        className={`group relative min-h-[44px] ${iconOnly ? 'flex items-center gap-1 px-3 py-2.5' : `w-full flex items-center gap-2 min-w-0 px-3 py-2.5 ${labelFrom === 'lg' ? 'lg:gap-2 lg:px-4' : ''} xl:gap-2.5 xl:px-5 xl:py-3`} rounded-lg text-base md:text-lg font-semibold transition-colors ${
          isOpen
            ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'
            : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
        }`}
      >
        {icon}
        {!iconOnly && labelBp && !dropLabel && (
          <span className={`${labelBp.label} ${labelMaxClass} whitespace-normal break-keep leading-tight text-left align-middle`}>
            {label}
          </span>
        )}
        <NavPillTooltip
          text={tooltipText}
          align={align}
          hideFrom={iconOnly || dropLabel ? undefined : labelFrom}
          hidden={isOpen || !tooltipText}
        />
        {!iconOnly && (
          <ChevronDown size={16} className={`text-zinc-400 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
        )}
        {iconOnly && (
          <ChevronDown size={14} className={`text-zinc-400 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </button>
      {isOpen && (
        <div
          ref={panelRef}
          className={`absolute top-full mt-2 ${align === 'right' ? 'right-0' : 'left-0'} bg-white dark:bg-zinc-800 border-2 border-zinc-300 dark:border-zinc-700 ring-1 ring-black/5 dark:ring-white/10 rounded-xl shadow-2xl z-50 py-1.5 animate-fade-in max-h-[75vh] overflow-y-auto`}
          // #137: a string width (a CSS length) is the real width, so long titles wrap
          // instead of widening the panel past the screen. Every panel stays on screen.
          style={{ width: typeof width === 'string' ? width : undefined, minWidth: width || 280, maxWidth: 'calc(100vw - 1.5rem)' }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main menu dropdown for content, learning, progress, and help.
// ─────────────────────────────────────────────────────────────────────────────
function MainMenu({
  isOpen, onClose,
  learnMode, toggleLearnMode, learningProgress,
  explore, categories,
  onGetStarted, onOpenCheatSheet, onOpenGlossaryIndex,
  onOpenBuildIndex,
  activeCatColors,
  siteSection, setSiteSection,
  onStartTour,
  onReleaseAction,
}) {
  const [statsOpen, setStatsOpen] = useState(() => {
    try { return localStorage.getItem('vg-menu-stats-open') === 'true'; }
    catch { return false; }
  });

  const toggleStats = () => {
    setStatsOpen(prev => {
      const next = !prev;
      try { localStorage.setItem('vg-menu-stats-open', String(next)); } catch {}
      return next;
    });
  };

  if (!isOpen) return null;
  const { visited } = explore;
  const isBuild = siteSection === 'build';

  // Progress UI follows the active section so "Your Progress" always means
  // "your progress in the thing I am currently looking at".
  const isBuildSection = siteSection === 'build';
  const progress = isBuildSection ? explore.buildProgress : explore.progress;
  const progressSections = isBuildSection
    ? BUILD_LITERACY_CLUSTERS.map(cluster => ({
        id: cluster.id,
        name: cluster.title,
        items: cluster.topics,
        colors: getBuildClusterColors(cluster.id),
      }))
    : categories.map(cat => ({
        id: cat.id,
        name: cat.name,
        items: cat.items,
        colors: CATEGORY_COLORS[cat.id],
      }));

  const handleWelcome = () => {
    onGetStarted();
    onClose();
  };

  const handleCheatSheet = () => {
    onOpenCheatSheet();
    onClose();
  };

  const handleGlossaryIndex = () => {
    if (isBuild) onOpenBuildIndex?.();
    else onOpenGlossaryIndex?.();
    onClose();
  };

  const handleBuildLiteracy = () => {
    setSiteSection?.('build');
    onClose();
  };

  const handleUiGlossary = () => {
    setSiteSection?.('glossary');
    onClose();
  };

  const handleTour = () => {
    onStartTour?.();
    onClose();
  };

  return (
    <div className="w-[340px] max-w-[calc(100vw-64px)] text-zinc-700 dark:text-zinc-200">
      <div className="border-b border-zinc-100 dark:border-zinc-800 pb-2 mb-2">
        <SectionHeader icon={<BookText size={14} />} label="Content" />
        {siteSection === 'glossary' ? (
          <MenuItem icon={<BookText size={16} />} onClick={handleBuildLiteracy}>
            Build literacy
          </MenuItem>
        ) : (
          <MenuItem icon={<BookOpen size={16} />} onClick={handleUiGlossary}>
            UI glossary
          </MenuItem>
        )}
      </div>
      {/* LEARN section, hidden on 2xl+ where the Learning pill covers it */}
      <div className="2xl:hidden">
        <SectionHeader icon={<GraduationCap size={14} />} label="Learn" />
        <div className="pb-1.5">
          <button
            onClick={toggleLearnMode}
            data-tour="learning-checkpoint"
            className="w-full flex items-center gap-3 px-4 py-3 text-base hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
          >
            <GraduationCap size={16} />
            <div className="flex flex-col items-start min-w-0 text-left">
              <span className="font-medium">Learning Mode</span>
              <span className="text-sm text-zinc-500 dark:text-zinc-400 leading-normal mt-0.5">
                {learnMode
                  ? (learningProgress?.checkpointReady
                    ? 'Five-item quiz ready'
                    : `${learningProgress?.count || 0} of ${learningProgress?.total || 5} items until your quiz`)
                  : 'Quiz after every five items'}
              </span>
            </div>
            <span className={`ml-auto relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${learnMode ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700'}`}>
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${learnMode ? 'translate-x-6' : 'translate-x-1'}`} />
            </span>
          </button>
        </div>
      </div>

      {/* STATS section, collapsible, hidden on xl+ where the Progress pill covers it */}
      <div className="xl:hidden border-t border-zinc-100 dark:border-zinc-800">
        <button
          onClick={toggleStats}
          className="w-full flex items-center gap-2 px-4 pt-3 pb-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors"
          aria-expanded={statsOpen}
        >
          <Trophy size={14} />
          <span className="text-xs font-bold uppercase tracking-wider">Your Progress</span>
          <span className="ml-auto text-xs text-zinc-400 font-semibold">
            {progress.visited}/{progress.total}
            {progress.mastered > 0 && (
              <span className="text-indigo-500 ml-1.5">· {progress.mastered} ✓</span>
            )}
          </span>
          <ChevronRight size={16} className={`transition-transform ${statsOpen ? 'rotate-90' : ''}`} />
        </button>

        {statsOpen && (
          <div className="animate-fade-in">
            {/* Progress header, dual ring: outer = mastered, inner = visited */}
            <div className="px-4 pb-3 flex items-center gap-3">
              <span className="inline-flex items-center gap-2 shrink-0">
                <ProgressRing percent={progress.percent} masteredPercent={progress.masteredPercent} size={32} accentClass={activeCatColors.accent} trackClass="text-zinc-200 dark:text-zinc-800" />
                <span className="font-display text-2xl font-bold tabular-nums text-zinc-700 dark:text-zinc-200">{progress.visited}</span>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-zinc-900 dark:text-white leading-tight">
                  Your Progress
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5">
                  {progress.visited}/{progress.total} explored · {progress.copied} copied
                </p>
                {progress.mastered > 0 && (
                  <p className="text-xs text-indigo-500 leading-tight mt-0.5 font-semibold">
                    {progress.mastered} mastered ✓
                  </p>
                )}
              </div>
            </div>

            {/* Per-section progress bars (categories or build clusters) */}
            <div className="px-4 pb-3 space-y-2">
              {progressSections.map(section => {
                const cc = section.colors;
                const sectionVisited = section.items.filter(i => visited.has(i.id)).length;
                const sectionPercent = Math.round((sectionVisited / section.items.length) * 100);
                const isComplete = sectionVisited === section.items.length;
                return (
                  <div key={section.id}>
                    <div className="flex items-center gap-2 mb-1">
                      <div className={`w-2 h-2 rounded-full ${cc.dot}`} />
                      <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 truncate">{section.name}</span>
                      {isComplete && <Check size={14} className="text-indigo-500 shrink-0" />}
                      <span className="ml-auto text-xs text-zinc-400">{sectionVisited}/{section.items.length}</span>
                    </div>
                    <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${cc.gradient} transition-all duration-500`}
                        style={{ width: `${sectionPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        )}
      </div>

      {/* WHAT'S NEW, only below sm where the sparkles pill doesn't fit */}
      <WhatsNewMenuSection onAction={onReleaseAction} />

      {/* HELP section, hidden on 2xl+ where the Help pill covers it */}
      <div className="2xl:hidden border-t border-zinc-100 dark:border-zinc-800">
        <SectionHeader icon={<LifeBuoy size={14} />} label="Help" />
        <MenuItem
          icon={isBuild ? <BookText size={16} /> : <BookOpen size={16} />}
          onClick={handleGlossaryIndex}
        >
          {isBuild ? 'Build Literacy Index' : 'Glossary Index'}
        </MenuItem>
        <MenuItem icon={<Home size={16} />} onClick={handleWelcome}>
          Welcome Screen
        </MenuItem>
        <MenuItem icon={<Keyboard size={16} />} onClick={handleCheatSheet}>
          Cheat Sheet
          <kbd className="ml-auto text-sm md:text-base font-mono bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-zinc-500 dark:text-zinc-400">⌘/</kbd>
        </MenuItem>
        <MenuItem icon={<Compass size={16} />} onClick={handleTour}>
          Replay Tour
        </MenuItem>
      </div>
    </div>
  );
}

function SectionHeader({ icon, label }) {
  return (
    <div className="flex items-center gap-2 px-4 pt-3 pb-1.5 text-zinc-500 dark:text-zinc-400">
      {icon}
      <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
    </div>
  );
}

function MenuItem({ icon, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 text-base text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
    >
      {icon}
      {children}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SearchEmptyState - names the query and offers a reset that keeps search open (#109)
// ─────────────────────────────────────────────────────────────────────────────
function SearchEmptyState({ term, onClear }) {
  return (
    <div
      role="status"
      className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl z-50 p-4 text-center"
    >
      <p className="text-base text-zinc-700 dark:text-zinc-200 [overflow-wrap:anywhere]">
        No matches for &quot;{term.trim()}&quot;
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Try a shorter word, or clear the search to start again.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="mt-3 inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-zinc-300 dark:border-zinc-600 text-base font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
      >
        Clear search
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SearchResultsList - shared dropdown for unified glossary + build search
// ─────────────────────────────────────────────────────────────────────────────
function SearchResultsList({ results, onSelect, maxHeight = 'max-h-80' }) {
  const uiResults = results.filter(r => r.kind === 'ui');
  const buildResults = results.filter(r => r.kind === 'build');

  const renderRow = (r) => {
    const colors = r.kind === 'build'
      ? getBuildClusterColors(r.groupId)
      : (CATEGORY_COLORS[r.groupId] || CATEGORY_COLORS.overlays);
    return (
      <button
        key={`${r.kind}-${r.id}`}
        onClick={() => onSelect(r)}
        className="w-full flex items-start gap-3 px-4 py-3 text-base text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-left"
      >
        <div className={`mt-2 w-2.5 h-2.5 rounded-full ${colors.dot} shrink-0`} />
        <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <span className="min-w-0 sm:flex-1 sm:basis-1/2 break-words font-medium text-zinc-900 dark:text-white">{r.name}</span>
          <span className={`min-w-0 break-words text-sm ${colors.text} sm:ml-auto sm:max-w-full`}>{r.groupName}</span>
        </div>
      </button>
    );
  };

  const renderHeader = (label, count) => (
    <div className="px-4 pt-2 pb-1 flex items-center justify-between">
      <span className="text-xs font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
        {label}
      </span>
      <span className="text-xs text-zinc-500 dark:text-zinc-400">{count}</span>
    </div>
  );

  return (
    <div className={`absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl z-50 py-1.5 ${maxHeight} overflow-y-auto`}>
      {uiResults.length > 0 && (
        <>
          {renderHeader('UI components', uiResults.length)}
          {uiResults.map(renderRow)}
        </>
      )}
      {uiResults.length > 0 && buildResults.length > 0 && (
        <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
      )}
      {buildResults.length > 0 && (
        <>
          {renderHeader('Build literacy', buildResults.length)}
          {buildResults.map(renderRow)}
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TopNav
// ─────────────────────────────────────────────────────────────────────────────
export default function TopNav({
  darkMode, setDarkMode,
  learnMode, toggleLearnMode, learningProgress,
  activeItem, setActiveItem,
  activeBuildTopic, setActiveBuildTopic = () => {},
  categories, activeCatColors,
  siteSection = 'glossary', setSiteSection = () => {},
  onGetStarted, searchInputRef,
  explore, onOpenCheatSheet, onOpenGlossaryIndex,
  onOpenBuildIndex,
  onOpenScoreBreakdown,
  onStartTour,
  tourForceMenu = false,
  authState,
  syncStatus = 'idle',
  onOpenProof,
  showLearningControls = true,
}) {
  const [openDropdown, setOpenDropdown] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const desktopSearchButtonRef = useRef(null);
  const mobileSearchButtonRef = useRef(null);
  const searchOpenRef = useRef(false);
  const restoreSearchFocusRef = useRef(false);

  const closeSearchAndRestoreFocus = () => {
    restoreSearchFocusRef.current = true;
    setSearchOpen(false);
    setSearchTerm('');
  };

  useEffect(() => {
    searchOpenRef.current = searchOpen;
    if (searchOpen) {
      restoreSearchFocusRef.current = false;
      return;
    }
    if (!restoreSearchFocusRef.current) return;
    restoreSearchFocusRef.current = false;
    const button = typeof window.matchMedia === 'function'
      ? (window.matchMedia('(min-width: 768px)').matches
        ? desktopSearchButtonRef.current : mobileSearchButtonRef.current)
      : (desktopSearchButtonRef.current || mobileSearchButtonRef.current);
    button?.focus({ focusVisible: true });
  }, [searchOpen]);
  const [showScoreStoragePrompt, setShowScoreStoragePrompt] = useState(false);
  const [userMenuPreferredMode, setUserMenuPreferredMode] = useState(null);
  const scoreStorageUsage = useRef({ lastKey: null, count: 0 });

  const prevTourForceMenu = useRef(false);
  useEffect(() => {
    if (tourForceMenu && !prevTourForceMenu.current) {
      setOpenDropdown('menu');
    } else if (!tourForceMenu && prevTourForceMenu.current && openDropdown === 'menu') {
      setOpenDropdown(null);
    }
    prevTourForceMenu.current = tourForceMenu;
  }, [tourForceMenu]);

  useEffect(() => {
    if (authState?.user) {
      setShowScoreStoragePrompt(false);
      return;
    }
    if (authState?.authReady === false) return;

    const activeId = siteSection === 'build' ? activeBuildTopic : activeItem;
    const usageKey = `${siteSection}:${activeId || ''}`;
    if (activeId && scoreStorageUsage.current.lastKey !== usageKey) {
      scoreStorageUsage.current.lastKey = usageKey;
      scoreStorageUsage.current.count += 1;
    }

    if (
      scoreStorageUsage.current.count < SCORE_STORAGE_PROMPT_AFTER_VIEWS ||
      !explore?.score?.total ||
      learningProgress?.checkpointReady ||
      openDropdown
    ) return;

    try {
      const snoozedAt = Number(localStorage.getItem(SCORE_STORAGE_PROMPT_SNOOZE_KEY));
      if (snoozedAt && Date.now() - snoozedAt < SCORE_STORAGE_PROMPT_SNOOZE_MS) return;
    } catch {}

    setShowScoreStoragePrompt(true);
  }, [
    activeItem,
    activeBuildTopic,
    siteSection,
    authState?.user,
    authState?.authReady,
    explore?.score?.total,
    learningProgress?.checkpointReady,
    openDropdown,
  ]);

  const snoozeScoreStoragePrompt = useCallback(() => {
    try {
      localStorage.setItem(SCORE_STORAGE_PROMPT_SNOOZE_KEY, String(Date.now()));
    } catch {}
    setShowScoreStoragePrompt(false);
  }, []);

  const handleStoreScore = useCallback(() => {
    snoozeScoreStoragePrompt();
    setUserMenuPreferredMode('register');
    setOpenDropdown('user');
  }, [snoozeScoreStoragePrompt]);

  const activeCat = categories.find(c => c.items.some(i => i.id === activeItem));
  const activeItemData = activeCat?.items.find(i => i.id === activeItem);

  // Pre-resolve the active build topic + cluster so we can color everything
  // (cluster pill, dropdown, dots, progress ring) by the cluster's palette.
  const activeBuildTopicData = activeBuildTopic ? getBuildTopic(activeBuildTopic) : null;
  const activeBuildCluster = activeBuildTopicData
    ? getBuildCluster(activeBuildTopicData.clusterId)
    : BUILD_LITERACY_CLUSTERS[0];
  const activeBuildColors = getBuildClusterColors(activeBuildCluster?.id);

  const catColors = siteSection === 'build'
    ? activeBuildColors
    : (activeCat ? CATEGORY_COLORS[activeCat.id] : CATEGORY_COLORS.overlays);

  // Progress UI (rings + breakdown) follows the active section.
  const isBuildSection = siteSection === 'build';
  const activeProgress = isBuildSection ? explore.buildProgress : explore.progress;
  const progressRingColor = isBuildSection
    ? activeBuildColors.accent
    : activeCatColors.accent;
  const progressSections = isBuildSection
    ? BUILD_LITERACY_CLUSTERS.map(cluster => ({
        id: cluster.id,
        name: cluster.title,
        items: cluster.topics,
        colors: getBuildClusterColors(cluster.id),
      }))
    : categories.map(cat => ({
        id: cat.id,
        name: cat.name,
        items: cat.items,
        colors: CATEGORY_COLORS[cat.id],
      }));

  const handleSelectBuildCluster = (clusterId) => {
    const cluster = getBuildCluster(clusterId);
    if (cluster?.topics?.length) {
      setActiveBuildTopic(cluster.topics[0].id);
      setOpenDropdown(null);
    }
  };

  const handleSelectBuildTopic = (topicId) => {
    setActiveBuildTopic(topicId);
    setOpenDropdown(null);
  };

  const searchResults = (() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const uiHits = categories.flatMap(cat =>
      cat.items
        .filter(item => item.name.toLowerCase().includes(q))
        .map(item => ({
          kind: 'ui',
          id: item.id,
          name: item.name,
          groupId: cat.id,
          groupName: cat.name,
        }))
    );
    const buildHits = BUILD_LITERACY_CLUSTERS.flatMap(cluster =>
      (cluster.topics || [])
        .filter(t =>
          t.title.toLowerCase().includes(q) ||
          (t.summary && t.summary.toLowerCase().includes(q))
        )
        .map(t => ({
          kind: 'build',
          id: t.id,
          name: t.title,
          groupId: cluster.id,
          groupName: cluster.title,
        }))
    );
    return [...uiHits, ...buildHits];
  })();

  const handleSelectCategory = (catId) => {
    const cat = categories.find(c => c.id === catId);
    if (cat) {
      setActiveItem(cat.items[0].id);
      setOpenDropdown(null);
    }
  };

  const handleSelectComponent = (itemId) => {
    setActiveItem(itemId);
    setOpenDropdown(null);
  };

  // Deep links from What's New entries into the feature they showcase.
  const handleReleaseAction = (action) => {
    if (!action) return;
    setOpenDropdown(null);
    switch (action.kind) {
      case 'glossary':
        setSiteSection('glossary');
        if (action.id) setActiveItem(action.id);
        break;
      case 'build':
        setSiteSection('build');
        if (action.id) setActiveBuildTopic(action.id);
        break;
      case 'tour': onStartTour?.(); break;
      case 'proof': onOpenProof?.(); break;
      case 'score': onOpenScoreBreakdown?.(); break;
      case 'account': setOpenDropdown('user'); break;
      default: break;
    }
  };

  const handleSearchSelect = (result) => {
    if (result.kind === 'build') {
      setActiveBuildTopic(result.id);
      setSiteSection('build');
    } else {
      setActiveItem(result.id);
      setSiteSection('glossary');
    }
    setSearchTerm('');
    setSearchOpen(false);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  // #111: an outside click closes search, the same as Esc. Anything inside a
  // [data-search-root] (input, results, close button, Search triggers) stays.
  useEffect(() => {
    if (!searchOpen) return undefined;
    const handleOutside = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-search-root]')) return;
      setSearchOpen(false);
      setSearchTerm('');
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [searchOpen]);

  useEffect(() => {
    let escapeFocus = null;
    const captureEscapeFocus = (e) => {
      if (e.key === 'Escape') escapeFocus = document.activeElement;
    };
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
      if (e.key === 'Escape') {
        // Legacy modals use full-screen backdrops without dialog semantics.
        const modal = [...document.querySelectorAll(
          '[aria-modal="true"], .fixed.inset-0[class*="backdrop-blur"]'
        )].some(element => {
          const style = window.getComputedStyle(element);
          return style.position === 'fixed' &&
            !element.closest('[hidden], [aria-hidden="true"]') &&
            style.display !== 'none' && style.visibility !== 'hidden';
        });
        if (e.defaultPrevented || modal) return;
        setOpenDropdown(null);
        if (searchOpenRef.current) {
          const active = escapeFocus;
          if (active === document.body || active?.closest('[data-search-root]')) {
            closeSearchAndRestoreFocus();
          } else {
            setSearchOpen(false);
            setSearchTerm('');
          }
        }
      }
    };
    window.addEventListener('keydown', captureEscapeFocus, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', captureEscapeFocus, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchInputRef]);

  return (
    <>
    <header className="app-shell-header relative max-sm:sticky max-sm:top-0 bg-white dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 shrink-0 z-50">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute inset-0 bg-gradient-to-r ${catColors.gradient} opacity-[0.10] dark:opacity-[0.18] transition-opacity duration-500`} />
      </div>
      <div className="relative flex items-center justify-between gap-2 px-3 sm:px-4 md:px-6 min-h-20">
        {/* Left: Logo + pills. min-w-0 flex-1 keeps this cluster from covering Whats New / VibeScore. Do not overflow-hidden this ancestor: category dropdowns are absolute and would clip. Titles wrap on spaces (DESIGN.md). min-h-20 grows with a wrapped label so the panes below stay visible (#43). */}
        <div data-testid="nav-left-cluster" className="flex flex-nowrap items-center gap-1.5 sm:gap-2 md:gap-3 min-w-0 flex-1 overflow-visible pr-2">
          <button
            onClick={onGetStarted}
            className="group relative flex items-center gap-2 lg:gap-3 font-bold tracking-tight text-zinc-900 dark:text-white shrink-0"
            aria-label="VibeGlossary, welcome screen"
          >
            <img src="/logo.png" alt="" className="w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-xl object-cover" />
            <span className="hidden min-[1800px]:inline text-2xl">VibeGlossary</span>
            <HoverTip text="Welcome screen" />
          </button>

          <div className="flex shrink-0 items-center rounded-xl bg-zinc-100 dark:bg-zinc-900 p-0.5 sm:p-1 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setSiteSection('glossary')}
              aria-label="UI Glossary"
              aria-current={siteSection === 'glossary' ? 'page' : undefined}
              className={`flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] xl:min-w-0 px-2.5 xl:px-3 py-2 rounded-lg text-base font-semibold transition-colors ${
                siteSection === 'glossary'
                  ? 'bg-white dark:bg-zinc-800 shadow-sm text-zinc-900 dark:text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <BookOpen size={20} className="shrink-0 xl:hidden" aria-hidden />
              <span className="hidden xl:inline">UI Glossary</span>
            </button>
            <button
              type="button"
              onClick={() => setSiteSection('build')}
              aria-label="Build literacy"
              aria-current={siteSection === 'build' ? 'page' : undefined}
              className={`flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] xl:min-w-0 px-2.5 xl:px-3 py-2 rounded-lg text-base font-semibold transition-colors ${
                siteSection === 'build'
                  ? 'bg-white dark:bg-zinc-800 shadow-sm text-zinc-900 dark:text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <BookText size={20} className="shrink-0 xl:hidden" aria-hidden />
              <span className="hidden xl:inline">Build literacy</span>
            </button>
          </div>

          {siteSection === 'glossary' && (
          <div className="hidden lg:flex h-7 w-px bg-zinc-200 dark:bg-zinc-800 mx-1" />
          )}

          {/* Category */}
          {siteSection === 'glossary' && (
          <div className="hidden lg:block shrink-0">
            <PillDropdown
              icon={
                <span className={`flex items-center gap-1.5 ${catColors.accent}`}>
                  <span className={`w-2.5 h-2.5 rounded-full ${catColors.dot}`} />
                  {activeCat?.icon && cloneElement(activeCat.icon, { size: 20 })}
                </span>
              }
              label={activeCat?.name || 'Overlays'}
              labelFrom="2xl"
              labelMaxClass="min-w-0 max-w-full"
              isOpen={openDropdown === 'category'}
              onToggle={() => setOpenDropdown(openDropdown === 'category' ? null : 'category')}
              onClose={() => setOpenDropdown(null)}
              width={300}
            >
              {categories.map(cat => {
                const cc = CATEGORY_COLORS[cat.id];
                const isActive = activeCat?.id === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                      isActive
                        ? `${cc.bg} ${cc.text} font-semibold`
                        : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className={`w-2.5 h-2.5 rounded-full ${cc.dot}`} />
                    {cat.icon}
                    <span className="font-medium">{cat.name}</span>
                    <span className="ml-auto text-sm text-zinc-400">{cat.items.length}</span>
                  </button>
                );
              })}
            </PillDropdown>
          </div>
          )}

          {/* Component */}
          {siteSection === 'glossary' && (
          <div className="hidden lg:block shrink-0">
            <PillDropdown
              icon={<List size={20} className="text-zinc-500 dark:text-zinc-400" />}
              label={activeItemData?.name || 'Modal'}
              labelFit="clamp"
              labelFrom="xl"
              isOpen={openDropdown === 'component'}
              onToggle={() => setOpenDropdown(openDropdown === 'component' ? null : 'component')}
              onClose={() => setOpenDropdown(null)}
              width={300}
            >
              {activeCat?.items.map(item => {
                const isActive = item.id === activeItem;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectComponent(item.id)}
                    className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                      isActive
                        ? `${catColors.bg} ${catColors.text} font-semibold`
                        : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <span className="font-medium">{item.name}</span>
                  </button>
                );
              })}
            </PillDropdown>
          </div>
          )}

          {/* Build literacy: divider before the two pills */}
          {siteSection === 'build' && (
            <div className="hidden lg:flex h-7 w-px bg-zinc-200 dark:bg-zinc-800 mx-1" />
          )}

          {/* Build literacy: Cluster pill */}
          {siteSection === 'build' && (
            <div className="hidden lg:block shrink-0">
              <PillDropdown
                icon={
                  <span className={`flex items-center gap-1.5 ${activeBuildColors.accent}`}>
                    <span className={`w-2.5 h-2.5 rounded-full ${activeBuildColors.dot}`} />
                    {BUILD_CLUSTER_ICONS[activeBuildCluster?.id] || <Compass size={20} />}
                  </span>
                }
                label={activeBuildCluster?.title || 'Web foundations'}
                labelFrom="2xl"
                labelMaxClass="min-w-0 max-w-full"
                isOpen={openDropdown === 'build-cluster'}
                onToggle={() => setOpenDropdown(openDropdown === 'build-cluster' ? null : 'build-cluster')}
                onClose={() => setOpenDropdown(null)}
                width={320}
              >
                {BUILD_LITERACY_CLUSTERS.map(cluster => {
                  const isActive = activeBuildCluster?.id === cluster.id;
                  const cColors = getBuildClusterColors(cluster.id);
                  return (
                    <button
                      key={cluster.id}
                      onClick={() => handleSelectBuildCluster(cluster.id)}
                      className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                        isActive
                          ? `${cColors.bg} ${cColors.text} font-semibold`
                          : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className={`w-2.5 h-2.5 rounded-full ${cColors.dot}`} />
                      <span className={isActive ? cColors.accent : 'text-zinc-500 dark:text-zinc-400'}>
                        {BUILD_CLUSTER_ICONS[cluster.id]}
                      </span>
                      <span className="font-medium text-left">{cluster.title}</span>
                      <span className="ml-auto text-sm text-zinc-400 tabular-nums">{cluster.topics.length}</span>
                    </button>
                  );
                })}
              </PillDropdown>
            </div>
          )}

          {/* Build literacy: Topic pill */}
          {siteSection === 'build' && (
            <div className="hidden lg:block shrink-0">
              <PillDropdown
                icon={<List size={20} className="text-zinc-500 dark:text-zinc-400" />}
                label={activeBuildTopicData?.title || 'Pick a topic'}
                labelFit="clamp"
                labelFrom="xl"
                isOpen={openDropdown === 'build-topic'}
                onToggle={() => setOpenDropdown(openDropdown === 'build-topic' ? null : 'build-topic')}
                onClose={() => setOpenDropdown(null)}
                width={340}
              >
                {activeBuildCluster?.topics?.map(topic => {
                  const isActive = topic.id === activeBuildTopic;
                  const isMastered = explore.mastered.has(topic.id);
                  return (
                    <button
                      key={topic.id}
                      onClick={() => handleSelectBuildTopic(topic.id)}
                      className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                        isActive
                          ? `${activeBuildColors.bg} ${activeBuildColors.text} font-semibold`
                          : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <span className="font-medium text-left flex-1 min-w-0 whitespace-normal leading-snug [overflow-wrap:normal]">{topic.title}</span>
                      {isMastered && (
                        <Check size={14} className="text-indigo-500 shrink-0" aria-label="Mastered" />
                      )}
                    </button>
                  );
                })}
              </PillDropdown>
            </div>
          )}

        </div>

        {/* Right: Search + Menu. shrink-0 + z-20 so What's New / VibeScore stay visible (#15). */}
        <div data-testid="nav-right-cluster" className="flex items-center gap-2 shrink-0 relative z-20">
          {/* Learning + Help icon-only pills, only at 2xl+ where there's room.
              Below that they live inside the hamburger menu instead. */}
          <div className="hidden 2xl:flex items-center">
            <PillDropdown
              icon={<GraduationCap size={20} />}
              iconOnly
              label="Learning"
              ariaLabel="Learning"
              isOpen={openDropdown === 'learning'}
              onToggle={() => setOpenDropdown(openDropdown === 'learning' ? null : 'learning')}
              onClose={() => setOpenDropdown(null)}
              width={280}
              align="right"
            >
              <button
                onClick={() => { toggleLearnMode(); setOpenDropdown(null); }}
                data-tour="learning-checkpoint"
                className="w-full flex items-center gap-3 px-4 py-3 text-base text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
              >
                <GraduationCap size={16} />
                <div className="flex flex-col items-start min-w-0 text-left">
                  <span className="font-medium">Learning Mode</span>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400 leading-normal mt-0.5">
                    {learnMode
                      ? (learningProgress?.checkpointReady
                        ? 'Five-item quiz ready'
                        : `${learningProgress?.count || 0} of ${learningProgress?.total || 5} items until your quiz`)
                      : 'Quiz after every five items'}
                  </span>
                </div>
                <span className={`ml-auto relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${learnMode ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700'}`}>
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${learnMode ? 'translate-x-6' : 'translate-x-1'}`} />
                </span>
              </button>
            </PillDropdown>

            <PillDropdown
              icon={<LifeBuoy size={20} />}
              iconOnly
              label="Help"
              ariaLabel="Help"
              isOpen={openDropdown === 'help'}
              onToggle={() => setOpenDropdown(openDropdown === 'help' ? null : 'help')}
              onClose={() => setOpenDropdown(null)}
              width={260}
              align="right"
            >
              <button
                onClick={() => {
                  if (siteSection === 'build') onOpenBuildIndex?.();
                  else onOpenGlossaryIndex?.();
                  setOpenDropdown(null);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-base text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
              >
                {siteSection === 'build' ? <BookText size={16} /> : <BookOpen size={16} />}
                <span className="font-medium">
                  {siteSection === 'build' ? 'Build Literacy Index' : 'Glossary Index'}
                </span>
              </button>
              <button
                onClick={() => { onGetStarted(); setOpenDropdown(null); }}
                className="w-full flex items-center gap-3 px-4 py-3 text-base text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
              >
                <Home size={16} />
                <span className="font-medium">Welcome Screen</span>
              </button>
              <button
                onClick={() => { onOpenCheatSheet(); setOpenDropdown(null); }}
                className="w-full flex items-center gap-3 px-4 py-3 text-base text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
              >
                <Keyboard size={16} />
                <span className="font-medium">Cheat Sheet</span>
                <kbd className="ml-auto text-sm md:text-base font-mono bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-zinc-500 dark:text-zinc-400">⌘/</kbd>
              </button>
            </PillDropdown>
          </div>

          {/* Desktop: inline expanding search */}
          {searchOpen ? (
            <div data-search-root className="hidden md:block relative w-72 lg:w-96">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search components and build topics..."
                aria-label="Search components and build topics"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-12 py-2.5 text-base bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg outline-none focus:border-indigo-500 dark:focus:border-indigo-500 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                autoFocus
              />
              <button
                type="button"
                onClick={closeSearchAndRestoreFocus}
                className="group absolute right-0 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
                aria-label="Close search"
              >
                <X size={16} />
                <HoverTip text="Close search" align="right" />
              </button>
              {searchResults.length > 0 && (
                <SearchResultsList results={searchResults} onSelect={handleSearchSelect} />
              )}
              {searchTerm.trim() && searchResults.length === 0 && (
                <SearchEmptyState term={searchTerm} onClear={handleClearSearch} />
              )}
            </div>
          ) : (
            <button
              onClick={() => { setSearchOpen(true); setTimeout(() => searchInputRef.current?.focus(), 50); }}
              data-search-root
              data-tour="search"
              className="group relative hidden md:flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 py-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
              ref={desktopSearchButtonRef}
              aria-label="Search (⌘K)"
            >
              <Search size={20} />
              <kbd className="hidden xl:flex items-center text-sm md:text-base font-mono bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded text-zinc-400 leading-none">⌘K</kbd>
              <HoverTip text="Search" align="right" />
            </button>
          )}

          {/* Mobile: icon-only search toggle */}
          <button
            onClick={() => { setSearchOpen(!searchOpen); setTimeout(() => searchInputRef.current?.focus(), 50); }}
            data-search-root
            className="group relative md:hidden flex items-center justify-center min-w-[44px] min-h-[44px] p-2.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
            ref={mobileSearchButtonRef}
            aria-label="Search"
          >
            <Search size={20} />
          </button>

          {/* What's New: xl+ only so tablet headers stay one row */}
          <div className="hidden xl:block">
            <WhatsNewMenu
              isOpen={openDropdown === 'whatsnew'}
              onToggle={() => setOpenDropdown(openDropdown === 'whatsnew' ? null : 'whatsnew')}
              onClose={() => setOpenDropdown(null)}
              onAction={handleReleaseAction}
            />
          </div>

          {/* VibeScore pill, opens the breakdown modal */}
          {showLearningControls && explore?.score && onOpenScoreBreakdown && (
            <div data-tour="vibe-score" className="hidden xl:block">
              <VibeScorePill
                score={explore.score}
                level={explore.level}
                onClick={onOpenScoreBreakdown}
                classBarMet={explore.score.total >= CLASS_BAR_POINTS}
                onOpenProof={onOpenProof}
              />
            </div>
          )}

          {/* Your Progress pill between search and hamburger */}
          {showLearningControls && <div className="hidden xl:block min-w-0">
            <PillDropdown
              icon={
                <ProgressRing percent={activeProgress.percent} size={24} accentClass={progressRingColor} trackClass="text-zinc-200 dark:text-zinc-800" />
              }
              iconOnly
              label="Progress"
              ariaLabel={`${isBuildSection ? 'Build literacy' : 'UI glossary'} progress: ${activeProgress.visited} of ${activeProgress.total}`}
              isOpen={openDropdown === 'progress'}
              onToggle={() => setOpenDropdown(openDropdown === 'progress' ? null : 'progress')}
              onClose={() => setOpenDropdown(null)}
              align="right"
              width={320}
            >
              <div className="px-4 pt-3 pb-2 flex items-center gap-3">
                <span className="inline-flex items-center gap-2 shrink-0">
                  <ProgressRing percent={activeProgress.percent} masteredPercent={activeProgress.masteredPercent} size={32} accentClass={progressRingColor} trackClass="text-zinc-200 dark:text-zinc-800" />
                  <span className="font-display text-2xl font-bold tabular-nums text-zinc-700 dark:text-zinc-200">{activeProgress.visited}</span>
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-zinc-900 dark:text-white leading-tight">
                    {isBuildSection ? 'Build literacy progress' : 'UI glossary progress'}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5">
                    {activeProgress.visited}/{activeProgress.total} explored · {activeProgress.copied} copied
                  </p>
                  {activeProgress.mastered > 0 && (
                    <p className="text-xs text-indigo-500 leading-tight mt-0.5 font-semibold">
                      {activeProgress.mastered} mastered ✓
                    </p>
                  )}
                </div>
              </div>
              <div className="px-4 pb-3 space-y-2">
                {progressSections.map(section => {
                  const cc = section.colors;
                  const sectionVisited = section.items.filter(i => explore.visited.has(i.id)).length;
                  const sectionPercent = Math.round((sectionVisited / section.items.length) * 100);
                  const isComplete = sectionVisited === section.items.length;
                  return (
                    <div key={section.id}>
                      <div className="flex items-center gap-2 mb-1">
                        <div className={`w-2 h-2 rounded-full ${cc.dot}`} />
                        <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 truncate">{section.name}</span>
                        {isComplete && <Check size={14} className="text-indigo-500 shrink-0" />}
                        <span className="ml-auto text-xs text-zinc-400">{sectionVisited}/{section.items.length}</span>
                      </div>
                      <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${cc.gradient} transition-all duration-500`}
                          style={{ width: `${sectionPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </PillDropdown>
          </div>}

          {/* Main menu trigger */}
          <div className="relative" data-tour="main-menu">
            <button
              onClick={() => setOpenDropdown(openDropdown === 'menu' ? null : 'menu')}
              className={`group relative flex items-center justify-center min-w-[44px] min-h-[44px] gap-1.5 pl-2.5 pr-2 py-1.5 rounded-full border transition-colors ${
                openDropdown === 'menu'
                  ? 'bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-600'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
              }`}
              aria-label="Open menu"
            >
              <MenuIcon size={16} className="text-zinc-600 dark:text-zinc-300" />
              <HoverTip text="Menu" align="right" hidden={openDropdown === 'menu'} />
              <ProgressRing className="md:hidden" percent={activeProgress.percent} size={24} accentClass={progressRingColor} />
            </button>

            {openDropdown === 'menu' && (
              <Popover
                isOpen={openDropdown === 'menu'}
                onClose={() => setOpenDropdown(null)}
                align="right"
                width={320}
              >
                <MainMenu
                  isOpen
                  onClose={() => setOpenDropdown(null)}
                  explore={explore}
                  categories={categories}
                  onGetStarted={onGetStarted}
                  onOpenCheatSheet={onOpenCheatSheet}
                  onOpenGlossaryIndex={onOpenGlossaryIndex}
                  onOpenBuildIndex={onOpenBuildIndex}
                  learnMode={learnMode}
                  toggleLearnMode={toggleLearnMode}
                  learningProgress={learningProgress}
                  activeCatColors={activeCatColors}
                  siteSection={siteSection}
                  setSiteSection={setSiteSection}
                  onStartTour={onStartTour}
                  onReleaseAction={handleReleaseAction}
                />
              </Popover>
            )}
          </div>

          {/* Account, optional sign-in that backs up progress and badges */}
          <UserMenu
            isOpen={openDropdown === 'user'}
            onToggle={() => {
              setUserMenuPreferredMode(null);
              setOpenDropdown(openDropdown === 'user' ? null : 'user');
            }}
            onClose={() => {
              setOpenDropdown(null);
              setUserMenuPreferredMode(null);
            }}
            auth={authState}
            syncStatus={syncStatus}
            score={explore?.score}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
            preferredMode={userMenuPreferredMode}
            onOpenScoreBreakdown={onOpenScoreBreakdown}
            onOpenProof={onOpenProof}
            onResetProgress={explore?.resetProgress}
          />
        </div>
      </div>

      {/* Mobile search overlay, underneath the menu on small devices */}
      {searchOpen && (
        <div data-search-root className="relative z-30 md:hidden border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 animate-fade-in">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search components and build topics..."
              aria-label="Search components and build topics"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-12 py-3 text-base bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl outline-none focus:border-indigo-500 dark:focus:border-indigo-500 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
              autoFocus
            />
            <button
              type="button"
              onClick={closeSearchAndRestoreFocus}
              className="group absolute right-0 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
              aria-label="Close search"
            >
              <X size={16} />
              <HoverTip text="Close search" align="right" />
            </button>
            {searchResults.length > 0 && (
              <SearchResultsList results={searchResults} onSelect={handleSearchSelect} maxHeight="max-h-64" />
            )}
            {searchTerm.trim() && searchResults.length === 0 && (
              <SearchEmptyState term={searchTerm} onClear={handleClearSearch} />
            )}
          </div>
        </div>
      )}

      {showScoreStoragePrompt && (
        <ScoreStoragePrompt
          score={explore?.score?.total || 0}
          onStore={handleStoreScore}
          onLater={snoozeScoreStoragePrompt}
        />
      )}

    </header>

      {/* Mobile nav, icon-only cluster + topic dropdowns for Build literacy.
          #137: outside the header so that below sm only the 80px top bar stays pinned
          and this row scrolls away with the content. From sm up the shell does not
          scroll, so the row stays where it always was. */}
      {siteSection === 'build' && (
      <MobileCrumbsShell gradient={catColors.gradient}>
      <div data-mobile-crumbs className="px-3 py-2 flex items-center gap-2 max-sm:min-h-[80px]">
        <PillDropdown
          iconOnly
          ariaLabel={`Cluster: ${activeBuildCluster?.title || 'Web foundations'}`}
          className="max-sm:max-w-[48%]"
          icon={
            <span className={`flex min-w-0 items-center gap-1.5 ${activeBuildColors.accent}`}>
              <span className={`w-2 h-2 rounded-full max-sm:hidden ${activeBuildColors.dot}`} />
              <span className="shrink-0">{BUILD_CLUSTER_ICONS[activeBuildCluster?.id] || <Compass size={16} />}</span>
              <span className="min-w-0 text-left text-base font-semibold leading-tight line-clamp-2 sm:hidden [overflow-wrap:normal] [word-break:normal]">
                {activeBuildCluster?.title || 'Web foundations'}
              </span>
            </span>
          }
          isOpen={openDropdown === 'mob-build-cluster'}
          onToggle={() => setOpenDropdown(openDropdown === 'mob-build-cluster' ? null : 'mob-build-cluster')}
          onClose={() => setOpenDropdown(null)}
          width={260}
        >
          {BUILD_LITERACY_CLUSTERS.map(cluster => {
            const isActive = activeBuildCluster?.id === cluster.id;
            const cColors = getBuildClusterColors(cluster.id);
            return (
              <button
                key={cluster.id}
                onClick={() => handleSelectBuildCluster(cluster.id)}
                className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                  isActive
                    ? `${cColors.bg} ${cColors.text} font-semibold`
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className={`w-2.5 h-2.5 rounded-full ${cColors.dot}`} />
                {BUILD_CLUSTER_ICONS[cluster.id]}
                <span className="font-medium">{cluster.title}</span>
              </button>
            );
          })}
        </PillDropdown>

        <span className="text-zinc-300 dark:text-zinc-700 max-sm:hidden">/</span>

        <PillDropdown
          iconOnly
          ariaLabel={`Topic: ${activeBuildTopicData?.title || 'Pick a topic'}`}
          label={activeBuildTopicData?.title || 'Pick a topic'}
          className="flex-1 min-w-0"
          icon={
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-zinc-700 dark:text-zinc-200 font-semibold text-base">
              <List size={16} className="shrink-0 text-zinc-400" />
              {/* #133: wraps at word boundaries, 2 lines at most. The Tip carries the full name. */}
              <span className="min-w-0 flex-1 text-left leading-tight line-clamp-2 [overflow-wrap:normal] [word-break:normal]">{activeBuildTopicData?.title || 'Pick a topic'}</span>
            </span>
          }
          isOpen={openDropdown === 'mob-build-topic'}
          onToggle={() => setOpenDropdown(openDropdown === 'mob-build-topic' ? null : 'mob-build-topic')}
          onClose={() => setOpenDropdown(null)}
          align="right"
          width="min(20rem, calc(100vw - 1.5rem))"
        >
          {activeBuildCluster?.topics?.map(topic => {
            const isActive = topic.id === activeBuildTopic;
            const isMastered = explore.mastered.has(topic.id);
            return (
              <button
                key={topic.id}
                onClick={() => handleSelectBuildTopic(topic.id)}
                className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                  isActive
                    ? `${activeBuildColors.bg} ${activeBuildColors.text} font-semibold`
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <span className="font-medium text-left flex-1 min-w-0 whitespace-normal leading-snug [overflow-wrap:normal]">{topic.title}</span>
                {isMastered && <Check size={14} className="text-indigo-500 shrink-0" aria-label="Mastered" />}
              </button>
            );
          })}
        </PillDropdown>
      </div>
      </MobileCrumbsShell>
      )}

      {/* Mobile nav, icon-only category + component dropdowns */}
      {siteSection === 'glossary' && (
      <MobileCrumbsShell gradient={catColors.gradient}>
      <div data-mobile-crumbs className="px-3 py-2 flex items-center gap-2 max-sm:min-h-[80px]">
        <PillDropdown
          iconOnly
          ariaLabel={`Category: ${activeCat?.name || 'Overlays'}`}
          className="max-sm:max-w-[48%]"
          icon={
            <span className={`flex min-w-0 items-center gap-1.5 ${catColors.accent}`}>
              <span className={`w-2 h-2 rounded-full max-sm:hidden ${catColors.dot}`} />
              <span className="shrink-0">{activeCat?.icon}</span>
              <span className="min-w-0 text-left text-base font-semibold leading-tight line-clamp-2 sm:hidden [overflow-wrap:normal] [word-break:normal]">
                {activeCat?.name || 'Overlays'}
              </span>
            </span>
          }
          isOpen={openDropdown === 'mob-cat'}
          onToggle={() => setOpenDropdown(openDropdown === 'mob-cat' ? null : 'mob-cat')}
          onClose={() => setOpenDropdown(null)}
          width={240}
        >
          {categories.map(cat => {
            const cc = CATEGORY_COLORS[cat.id];
            const isActive = activeCat?.id === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                  isActive
                    ? `${cc.bg} ${cc.text} font-semibold`
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className={`w-2.5 h-2.5 rounded-full ${cc.dot}`} />
                {cat.icon}
                <span className="font-medium">{cat.name}</span>
              </button>
            );
          })}
        </PillDropdown>

        <span className="text-zinc-300 dark:text-zinc-700 max-sm:hidden">/</span>

        <PillDropdown
          iconOnly
          ariaLabel={`Component: ${activeItemData?.name || 'Modal'}`}
          label={activeItemData?.name || 'Modal'}
          className="flex-1 min-w-0"
          icon={
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-zinc-700 dark:text-zinc-200 font-semibold text-base">
              <List size={16} className="shrink-0 text-zinc-400" />
              <span className="min-w-0 flex-1 text-left leading-tight line-clamp-2 [overflow-wrap:normal] [word-break:normal]">{activeItemData?.name || 'Modal'}</span>
            </span>
          }
          isOpen={openDropdown === 'mob-comp'}
          onToggle={() => setOpenDropdown(openDropdown === 'mob-comp' ? null : 'mob-comp')}
          onClose={() => setOpenDropdown(null)}
          align="right"
          width="min(20rem, calc(100vw - 1.5rem))"
        >
          {activeCat?.items.map(item => {
            const isActive = item.id === activeItem;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectComponent(item.id)}
                className={`w-full flex items-center gap-3 px-5 py-3.5 text-base transition-colors ${
                  isActive
                    ? `${catColors.bg} ${catColors.text} font-semibold`
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <span className="font-medium min-w-0 text-left whitespace-normal leading-snug [overflow-wrap:normal]">{item.name}</span>
              </button>
            );
          })}
        </PillDropdown>
      </div>
      </MobileCrumbsShell>
      )}
    </>
  );
}
