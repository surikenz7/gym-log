import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useSettings } from './state/settings';
import { Share } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Onboarding, useOnboarding, type OnboardingStart } from './screens/Onboarding';
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { TabPager } from './components/TabPager';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { IS_NATIVE, isStandalone } from './lib/platform';
import { DialogHost, Portal, spring, ToastHost } from './components/ui';
import { Dock, DOCK_TABS } from './components/Dock';
import { RankSync } from './lib/useProgress';
import { ActiveWorkout, MiniWorkoutBar, RestWatcher } from './screens/ActiveWorkout';
import { useWorkout } from './state/workout';
import { Home } from './screens/Home';
import { Profile } from './screens/Profile';
import { Compete } from './screens/Compete';
import { DecoSync } from './screens/Decorations';
import { RewardSync } from './components/RewardSync';
import { CloudSync } from './cloud/CloudSync';
import { SocialSync } from './cloud/socialStore';
import { useStoryUI } from './cloud/storyStore';
import { MessageBanner } from './components/MessageBanner';
import { WorkoutTab } from './screens/WorkoutTab';
import { t } from './i18n';
import { useYearBarVisible, YearBar } from './components/YearBits';
import { HolidayFx } from './components/EventBits';
import { DecoSheetHost } from './components/DecoSheet';
import { TipHost } from './components/TipSheet';
import { useActiveEvent } from './lib/useEvent';
// screens you open now and then are loaded the first time they're needed
/*
 * Screens you open from a tab, not tabs themselves: split out so the app starts faster, then
 * fetched in the background right after the first screen is up so opening them stays instant.
 */
const loadExercises = () => import('./screens/Exercises');
const loadDetail = () => import('./screens/WorkoutDetail');
const loadRanks = () => import('./screens/Ranks');
const loadLevels = () => import('./screens/Levels');
const loadRoutineEditor = () => import('./screens/RoutineEditor');
const Exercises = lazy(() => loadExercises().then((m) => ({ default: m.Exercises })));
const ExercisePage = lazy(() => loadExercises().then((m) => ({ default: m.ExercisePage })));
const WorkoutDetail = lazy(() => loadDetail().then((m) => ({ default: m.WorkoutDetail })));
const WorkoutEdit = lazy(() => loadDetail().then((m) => ({ default: m.WorkoutEdit })));
const Summary = lazy(() => loadDetail().then((m) => ({ default: m.Summary })));
const Ranks = lazy(() => loadRanks().then((m) => ({ default: m.Ranks })));
const Levels = lazy(() => loadLevels().then((m) => ({ default: m.Levels })));
const RoutineEditor = lazy(() => loadRoutineEditor().then((m) => ({ default: m.RoutineEditor })));
function preloadScreens() {
  const run = () => [loadExercises, loadDetail, loadRanks, loadLevels, loadRoutineEditor].forEach((f) => void f().catch(() => {}));
  const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

const CalendarPage = lazy(() => import('./screens/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const Explore = lazy(() => import('./screens/Explore').then((m) => ({ default: m.Explore })));
const HevyImport = lazy(() => import('./screens/HevyImport').then((m) => ({ default: m.HevyImport })));
const Measures = lazy(() => import('./screens/Measures').then((m) => ({ default: m.Measures })));
const Statistics = lazy(() => import('./screens/Statistics').then((m) => ({ default: m.Statistics })));
const Trophies = lazy(() => import('./screens/Trophies').then((m) => ({ default: m.Trophies })));
const Decorations = lazy(() => import('./screens/Decorations').then((m) => ({ default: m.Decorations })));
const Social = lazy(() => import('./screens/SocialHub').then((m) => ({ default: m.Social })));
const FriendProfile = lazy(() => import('./screens/SocialHub').then((m) => ({ default: m.FriendProfile })));
const FriendWorkout = lazy(() => import('./screens/SocialHub').then((m) => ({ default: m.FriendWorkout })));
const Chat = lazy(() => import('./screens/SocialHub').then((m) => ({ default: m.Chat })));
const SharedRoutine = lazy(() => import('./screens/SharedRoutine').then((m) => ({ default: m.SharedRoutine })));
const StoryEditor = lazy(() => import('./screens/StoryEditor').then((m) => ({ default: m.StoryEditor })));
const YearChallengePage = lazy(() => import('./screens/YearChallenge').then((m) => ({ default: m.YearChallengePage })));
const StoryViewer = lazy(() => import('./screens/StoryViewer').then((m) => ({ default: m.StoryViewer })));

/** Story editor / viewer overlays (see useStoryUI). */
function StoryHost() {
  const { editor, viewer } = useStoryUI();
  return <Suspense fallback={null}>{editor ? <StoryEditor /> : viewer ? <StoryViewer key={viewer} uid={viewer} /> : null}</Suspense>;
}
const Settings = lazy(() => import('./screens/Settings').then((m) => ({ default: m.Settings })));
const Appearance = lazy(() => import('./screens/Appearance').then((m) => ({ default: m.Appearance })));


/*
 * iOS-style page transitions: a pushed page slides in from the right over the one below (which
 * drifts a little to the left), and going back slides it away again. iOS's own edge-swipe back
 * already animated the page, so a back that follows an edge swipe switches instantly.
 */
let edgeSwipeAt = 0;
let edgeStart: number | null = null;
if (typeof window !== 'undefined') {
  const opt = { passive: true, capture: true } as const;
  addEventListener('touchstart', (e) => {
    const x = e.touches[0]?.clientX ?? 99;
    edgeStart = x < 24 || x > innerWidth - 24 ? x : null;
  }, opt);
  // a tap on the back button near the edge doesn't count, only a swipe that starts there
  addEventListener('touchmove', (e) => {
    if (edgeStart != null && Math.abs((e.touches[0]?.clientX ?? edgeStart) - edgeStart) > 30) edgeSwipeAt = Date.now();
  }, opt);
  addEventListener('touchcancel', () => void (edgeStart != null && (edgeSwipeAt = Date.now())), opt);
}
type Dir = 1 | -1 | 0 | 'none';
const EASE = [0.32, 0.72, 0, 1] as const;
const PAGE = {
  enter: (d: Dir) => (d === 1 ? { x: '100%', opacity: 1 } : d === -1 ? { x: '-28%', opacity: 1 } : d === 0 ? { x: 0, opacity: 0 } : { x: 0, opacity: 1 }),
  center: { x: 0, opacity: 1, zIndex: 10, transition: { duration: 0.42, ease: EASE } },
  exit: (d: Dir) => ({
    ...(d === 1 ? { x: '-28%', opacity: 1 } : d === -1 ? { x: '100%', opacity: 1 } : { x: 0, opacity: d === 'none' ? 1 : 0 }),
    zIndex: d === -1 ? 11 : 9,
    transition: { duration: d === 'none' ? 0 : 0.42, ease: EASE },
  }),
};

function useRouteDir(pathname: string): Dir {
  const type = useNavigationType();
  const last = useRef(pathname);
  const dir = useRef<Dir>(1);
  if (last.current !== pathname) {
    last.current = pathname;
    dir.current = type === 'POP' ? (Date.now() - edgeSwipeAt < 1500 ? 'none' : -1) : type === 'REPLACE' ? 0 : 1;
  }
  return dir.current;
}

function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  return (
    <Portal>
      <AnimatePresence>
        {needRefresh && (
          <motion.button
            onClick={() => updateServiceWorker(true)}
            className="fixed inset-x-4 top-0 z-[70] mt-3 cut grad px-4 py-3 text-center text-sm font-semibold shadow-xl"
            style={{ marginTop: 'calc(var(--sat) + 12px)' }}
            initial={{ y: -80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -80, opacity: 0 }}
            transition={spring}
          >
            {t('New version available · tap to update')}
          </motion.button>
        )}
      </AnimatePresence>
    </Portal>
  );
}

function InstallHint() {
  const standalone = isStandalone();
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('installHintDismissed') === '1';
    } catch {
      return false;
    }
  });
  if (standalone || !ios || dismissed) return null;
  const close = () => {
    setDismissed(true);
    try {
      localStorage.setItem('installHintDismissed', '1');
    } catch {
      /* ignore */
    }
  };
  return (
    <motion.div className="mx-3 mb-2 cut bg-card2 p-3 text-sm ring-1 ring-line" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      <div className="flex items-start gap-3">
        <Share size={20} className="mt-0.5 shrink-0 text-accent" />
        <div className="flex-1">
          Install the app: tap <b>{t('Share')}</b> then <b>{t('Add to Home Screen')}</b>. It runs full screen and works offline.
        </div>
        <button onClick={close} className="text-muted">
          ✕
        </button>
      </div>
    </motion.div>
  );
}

export default function App() {
  const location = useLocation();
  const tabIndex = DOCK_TABS.findIndex((t) => t.to === location.pathname);
  const isTabRoot = tabIndex >= 0;
  // while a pushed page is open the tab strip stays where it was, underneath
  const lastTab = useRef(Math.max(0, tabIndex));
  if (isTabRoot) lastTab.current = tabIndex;
  const miniBar = useWorkout((s) => !!s.active && !s.open);
  const reduceMotion = useSettings((s) => !!s.reduceMotion);
  useEffect(() => void document.documentElement.classList.toggle('reduce-motion', reduceMotion), [reduceMotion]);
  const dir = useRouteDir(location.pathname);
  const yearBar = useYearBarVisible();
  const event = useActiveEvent();
  const fx = useSettings((s) => s.holidayFx !== false);
  const ycBar = isTabRoot && yearBar.visible;
  const needsOnboarding = useOnboarding();
  const [onboarding, setOnboarding] = useState<OnboardingStart | null>(null);
  useEffect(preloadScreens, []);
  useEffect(() => {
    // once open, the flow stays until it's finished (signing up mid-way doesn't close it)
    if (needsOnboarding) setOnboarding((o) => o ?? needsOnboarding);
  }, [needsOnboarding]);
  // Dock / pages stay underneath; the flow covers them until it's finished
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>
    <div className={`relative flex h-full flex-col ${isTabRoot ? 'has-dock' : ''} ${miniBar ? 'has-mini' : ''} ${ycBar ? 'has-yc' : ''}`}>
      <main className="relative min-h-0 flex-1">
        {isTabRoot && <div className="top-fade" />}
        <TabPager index={lastTab.current} pages={[<Home key="home" />, <WorkoutTab key="workout" />, <Compete key="compete" />, <Profile key="profile" />]} />
        <AnimatePresence initial={false} custom={dir}>
        {!isTabRoot && (
          <motion.div
            key={location.pathname}
            custom={dir}
            variants={PAGE}
            initial="enter"
            animate="center"
            exit="exit"
            className="page-layer absolute inset-0 z-10 bg-bg"
          >
            <Suspense fallback={null}>
            <Routes location={location}>
          <Route path="/explore" element={<Explore />} />
          <Route path="/ranks" element={<Ranks />} />
          <Route path="/levels" element={<Levels />} />
          <Route path="/history/:id" element={<WorkoutDetail />} />
          <Route path="/history/:id/edit" element={<WorkoutEdit />} />
          <Route path="/exercises" element={<Exercises />} />
          <Route path="/exercises/:id" element={<ExercisePage />} />
          <Route path="/statistics" element={<Statistics />} />
          <Route path="/measures" element={<Measures />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/trophies" element={<Trophies />} />
          <Route path="/decorations" element={<Decorations />} />
          <Route path="/friends" element={<Navigate to="/social" replace />} />
          <Route path="/social" element={<Social />} />
          <Route path="/u/:uid" element={<FriendProfile />} />
          <Route path="/u/:uid/w/:wid" element={<FriendWorkout />} />
          <Route path="/chat/:uid" element={<Chat />} />
          <Route path="/r/:code" element={<SharedRoutine />} />
          <Route path="/r/:slug/:code" element={<SharedRoutine />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/appearance" element={<Appearance />} />
          <Route path="/import/hevy" element={<HevyImport />} />
          <Route path="/routine/new" element={<RoutineEditor />} />
          <Route path="/routine/:id" element={<RoutineEditor />} />
          <Route path="/summary/:id" element={<Summary />} />
          <Route path="/year" element={<YearChallengePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </motion.div>
        )}
        </AnimatePresence>
      </main>
      {isTabRoot && <YearBar {...yearBar} />}
      {isTabRoot && event && fx && !reduceMotion && <HolidayFx ev={event} />}
      {/* floats over the page so content scrolls behind the glass */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20">
        <div className="pointer-events-auto">
          {isTabRoot && <InstallHint />}
          <MiniWorkoutBar />
          {isTabRoot && <Dock />}
        </div>
      </div>
      <ActiveWorkout />
      <RestWatcher />
      <RankSync />
      <DecoSync />
      <RewardSync />
      <AnimatePresence>{onboarding && <Onboarding key={onboarding} start={onboarding} onDone={() => setOnboarding(null)} />}</AnimatePresence>
      <CloudSync />
      <SocialSync />
      <StoryHost />
      <DecoSheetHost />
      <TipHost />
      <MessageBanner />
      <DialogHost />
      <ToastHost />
      {/* the store app is updated through the store */}
      {!IS_NATIVE && <UpdatePrompt />}
    </div>
    </MotionConfig>
  );
}
