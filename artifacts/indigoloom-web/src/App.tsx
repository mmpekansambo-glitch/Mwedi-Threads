import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ClerkProvider, SignIn, SignUp, useAuth, useClerk, useSignUp, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import {
  requestStashPhotoUpload, useAddProgress, useCreateProject, useDeleteProgressPhoto, useDeleteProject, useGetDashboard,
  usePreviewDesignerWebsiteTitle,
  useGetProject, useGetProjects, useStarProject, useUnstarProject, useUpdateProject,
  getGetDashboardQueryKey, getGetProjectQueryKey, getGetProjectsQueryKey,
  useCreateStashYarn, useDeleteStashYarn, useGetStashYarn, useGetStashYarns, useGetYarnCatalog, useUpdateStashYarn,
  getGetStashYarnQueryKey, getGetStashYarnsQueryKey, getGetYarnCatalogQueryKey,
  getGetCatalogReviewsQueryKey, getGetCatalogReviewAccessQueryKey, getGetSkeinSuggestionsQueryKey, getGetStashYarnReviewsQueryKey,
  useGetCatalogReviewAccess, useGetCatalogReviews, useGetStashYarnReviews, useResolveCatalogReview,
  requestFabricPhotoUpload, useCreateStashFabric, useDeleteStashFabric, useGetMyCrafts, useGetStashFabric, useGetStashFabrics, useUpdateMyCrafts, useUpdateMyCurrency, setProjectTotals, setSewingProjectTotals, setSewingProjectCardPhoto, useUpdateStashFabric,
  getGetMyCraftsQueryKey, getGetStashFabricQueryKey, getGetStashFabricsQueryKey,
  useCreateSewingProject, useDeleteSewingProject, useGetSewingOverview, useGetSewingProject, useGetSewingProjects, useUpdateSewingProject,
  getGetSewingOverviewQueryKey, getGetSewingProjectQueryKey, getGetSewingProjectsQueryKey,
  requestSewingToolPhotoUpload, useCreateSewingTool, useDeleteSewingTool, useGetSewingTool, useGetSewingTools, useUpdateSewingTool,
  getGetSewingToolQueryKey, getGetSewingToolsQueryKey,
  requestSewingPatternPhotoUpload, useCreateSewingPattern, useDeleteSewingPattern, useGetSewingPattern, useGetSewingPatterns, useUpdateSewingPattern,
  getGetSewingPatternQueryKey, getGetSewingPatternsQueryKey,
  requestYarnToolPhotoUpload, useCreateYarnTool, useDeleteYarnTool, useGetYarnTool, useGetYarnTools, useUpdateYarnTool,
  getGetYarnToolQueryKey, getGetYarnToolsQueryKey,
  acceptRenameOffer, careFrom, findRenameOffer, getSewingTools, getStashYarns, nameKey, refreshPaths, renameOfferText, renameSewingToolBrands, showRemoved, showSaved, skeinsLeftAfter,
} from '@workspace/api-client-react';
import { CrochetHookSize, KnittingNeedleSize, NeedleCableLength } from '@workspace/api-client-react';
import type { FabricCare, RenameOffer } from '@workspace/api-client-react';
import type { ProjectTotals } from '@workspace/api-client-react';
import type { CatalogField, CatalogReview, CreateProject, CreateStashFabric, CreateProgress, Crafts, Currency, ProjectDetail, FabricConstruction, FabricPrint, FabricType, FabricUnit, GeneralColor, Project, ProjectStatus, SewingMachineSetting, SewingNeedleSize, SewingNeedleType, SewingPattern, SewingPatternFormat, SewingPatternType, SewingProject, SewingStage, SewingTool, SewingToolCategory, SewingToolSection, StashFabric, StashYarn, UpdateProject, YarnNotionType, YarnTool, YarnToolMaterial, YarnToolSection, YarnWeight, KnittingNeedleType } from '@workspace/api-client-react';
import { FormProvider as Form, useForm, type UseFormReturn } from 'react-hook-form';
import {
  Archive, ArrowLeft, ArrowRight, ArrowUpDown, ArrowUpRight, Check,
  Camera, ChevronDown, ChevronRight, ChevronUp, CircleHelp, Feather, Filter,
  Box, FileText, Layers3, LogOut, Menu, Palette, Plus, Ruler, Scissors, Search, Shirt, Sparkles, Star, Trash2,
  X,
} from 'lucide-react';
import { projectSorts, sortProjects, sortStash, stashSorts, useSavedSort } from './lib/sorting';
import {
  Link, Redirect, Route, Switch, useLocation, useSearch, Router as WouterRouter,
} from 'wouter';
import { NameTile, nameHash } from '@/components/name-tile';
import { RoomBackdrop } from '@/components/room-backdrop';
import { FloatingBar, PinnedSwatch, StitchDivider, greetingFor, tiltFor } from '@/components/paper';
import { LandingMotion } from '@/components/landing-motion';
import { DateWheelField as ProjectDateField, formatWheelDate } from '@/components/date-wheel-field';
import {
  ProgressAmountField, ProgressMethodFields, amountDraftFor, defaultProgressSettings, progressAmountForApi,
  progressDetail, progressSettingsError, progressSettingsForApi, progressSettingsFromProject,
  type ProgressAmountDraft, type ProgressSettingsDraft,
} from '@/components/progress-method';
import { DashboardCharts } from '@/components/dashboard-charts';
import { WeeklyGoalCard } from '@/components/weekly-goal';
import { ProgressBar, ProgressEntryCard, uploadProgressPhoto } from '@/components/progress-entry';
import {
  BlendFields, ColorDot, DidYouMean, GeneralColorPicker, WeightWheelField, blendForApi, generalColors, useSettledValue, weightLabel, yarnWeights,
  type BlendDraft,
} from '@/components/yarn-fields';
import {
  ProjectYarnsField, describeProjectYarn, yarnDraftsFromProject, yarnsForApi, type YarnDraft,
} from '@/components/project-yarns';
import { SkeinSuggestions } from '@/components/skein-suggestions';
import { ArchiveNudge, ArchivedNote, UsedUpNudge, fabricArchive, fabricUsedUp, toolArchive, toolUsedUp, usedUp, yarnArchive } from '@/components/archive-nudge';
import { ProjectCounter } from '@/components/project-counter';
import { FinishUpPrompt, HoursRow, SpendRow } from '@/components/project-totals';
import { currencies } from '@/lib/money';
import { NameReviewButton, NameReviewForm, NameReviewList, catalogFieldLabels } from '@/components/name-review';
import { ErrorBoundary } from '@/components/error-boundary';
import {
  fabricConstructions, fabricName, fabricPhotoUrl, fabricPrints, fabricSize, fabricTypes, fabricUnits, labelFor, maxFabricPhotos, sizeForApi, OptionWheelField, FabricPrintImage,
} from '@/components/fabric-fields';
import { SuppliesField, SuppliesList } from '@/components/sewing-supplies';
import { CareField } from '@/components/care-fields';
import { MachineSettingsField, StageTrack, TapWheelRow, amountLeft, fabricAmount, machineNeedleSizes, machineNeedleTypes, machineSettingSummary, needleLabel, sewingStages, stageChange, stageIndex } from '@/components/sewing-fields';
import { ToolThumb, ToolTypeWheelField, categoryFor, quantityForApi, toolDetails, toolPhotoUrl, toolSections } from '@/components/sewing-tools';
import { NeedleIcon, YarnToolThumb, hookSizes, notionFor, sortYarnTools, yarnNeedleTypes, yarnNotionTypes, yarnToolDetails, yarnToolMaterials, yarnToolPhotoUrl, yarnToolSections, yarnToolTitle } from '@/components/yarn-tools';
import { trackEvent, trackSuccessfulAction } from '@/lib/analytics';
import { Toaster } from '@/components/ui/toaster';
import { SignpostHost, showSignpost } from '@/components/signpost';
import { NEW_NOTE, NoteEditingProvider, useNoteEditing, useNoteEditor } from '@/components/note-editing';
import { SewingJournal, sewingNotePhotoUrl } from '@/components/sewing-journal';
import { ChosenPatternRow, PatternThumb, SewingPatternPicker, patternDetails, patternForApi, patternFormats, patternPhotoUrl, patternTypes, timesMadeLabel, type ChosenPattern } from '@/components/sewing-patterns';
import { useAppearance, type AppearanceChoice } from '@/hooks/use-appearance';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

function stripBase(path: string) {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#395B50',
    colorForeground: '#1F2F16',
    colorMutedForeground: '#5A7684',
    colorDanger: '#a3413f',
    colorBackground: '#FFFFFF',
    colorInput: '#EEF2F9',
    colorInputForeground: '#1F2F16',
    colorNeutral: '#DDE5F3',
    fontFamily: 'Figtree, sans-serif',
    borderRadius: '1rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#FFFFFF] rounded-2xl w-[440px] max-w-full overflow-hidden shadow-sm',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#1F2F16] font-serif',
    headerSubtitle: 'text-[#5A7684]',
    socialButtonsBlockButtonText: 'text-[#1F2F16] font-medium',
    formFieldLabel: 'text-[#1F2F16] font-medium',
    footerActionLink: 'text-[#395B50] font-semibold',
    footerActionText: 'text-[#5A7684]',
    dividerText: 'text-[#5A7684]',
    identityPreviewEditButton: 'text-[#395B50]',
    formFieldSuccessText: 'text-[#395B50]',
    alertText: 'text-[#1F2F16]',
    logoBox: 'mb-4',
    logoImage: 'max-h-16',
    socialButtonsBlockButton: 'border-[#DDE5F3] bg-[#EEF2F9] hover:bg-[#DDE5F3]',
    formButtonPrimary: 'bg-[#395B50] hover:bg-[#2C4740] shadow-none',
    formFieldInput: 'bg-[#EEF2F9] border-[#DDE5F3] text-[#1F2F16]',
    footerAction: 'border-t border-[#DDE5F3]',
    dividerLine: 'bg-[#DDE5F3]',
    alert: 'bg-[#EEF2F9] border-[#DDE5F3]',
    otpCodeFieldInput: 'bg-[#EEF2F9] border-[#DDE5F3]',
    formFieldRow: 'mb-4',
    main: 'text-[#1F2F16]',
  },
};

function Brand({ light = false }: { light?: boolean }) {
  return <Link href="/" className={`brand-lockup ${light ? 'brand-light' : ''}`} data-testid="link-brand-home">
    <span className="brand-words"><span className="brand-name">Mwedi Threads</span></span>
  </Link>;
}

function HomeRoute() {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) return <Redirect to="/dashboard" />;
  return <Landing />;
}

function Landing() {
  return <main className="landing">
    <LandingMotion/>
    <nav className="landing-nav"><Brand /><span className="landing-nav-links"><Link href="/about">About</Link><Link href="/sign-in">Sign in</Link><Link href="/sign-up" className="landing-nav-signup">Sign up</Link></span></nav>
    <section className="landing-hero">
      <div className="hero-copy">
        <h1><span className="hero-word">Your hands</span> <span className="hero-word">are busy.</span><br/><em className="hero-word">Let your mind rest.</em></h1>
        <p className="hero-lede">Keep every cast-on, color choice and almost-finished hem in one place. No streaks to keep and no pressure to finish, just a record of the things you make and the small steps that got you there.</p>
        <div className="hero-actions">
          <Link href="/sign-up" className="button button-primary" data-testid="link-get-started">Sign up</Link>
          <Link href="/sign-in" className="button button-outline" data-testid="link-sign-in">Sign in</Link>
        </div>
      </div>
    </section>
    <LandingFooter/>
  </main>;
}

function LandingFooter() {
  return <footer className="landing-footer">
    <span>Made for makers, wherever the yarn takes you.</span>
    <div className="landing-footer-links"><Link href="/about" data-testid="link-about">About</Link><Link href="/sign-up">Your next project is waiting <ArrowRight size={15}/></Link></div>
  </footer>;
}

function AboutPage() {
  return <main className="landing landing-about">
    <nav className="about-nav"><Brand/></nav>
    <article className="about-page">
      <h1>About Mwedi Threads</h1>
      <img className="about-photo" src={`${basePath}/about-photo.jpg`} width={1200} height={800} alt="Mwengwe Mpekansambo smiling, surrounded by balls and skeins of yarn"/>
      <p>A crochet or knitting project lives in a lot of places at once: the pattern, the designer's page, the yarn label, the hook or needles, a photo of where you stopped. Those pieces end up spread across notes, bookmarks and camera rolls, and it is easy to lose your place. Mwedi Threads keeps the whole project journey together in one place.</p>

      <p>Mwedi Threads is the evolution of a vision for a platform that supports a fiber artist's whole journey: discover, plan, create, connect and grow. It starts with crocheters and knitters, and grows toward sourcing yarn, sharing patterns and the community around the craft.</p>

      <h2>What you can keep here</h2>
      <ul>
        <li>Every project, with its craft, status, pattern, designer and dates.</li>
        <li>The yarn you used (brand, type and color) and your hook or needles, with mm, US and UK sizes.</li>
        <li>Dated progress notes with photos, so you always know where you left off.</li>
        <li>Stars for your favorites, and a dashboard that shows your making habits over time.</li>
      </ul>

      <p className="about-credit">Made by Mwengwe Mpekansambo.</p>
    </article>
    <LandingFooter/>
  </main>;
}

function SignInPage() {
  return <div className="auth-screen"><div className="auth-ornament"><Brand/></div><div className="auth-panel"><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></div></div>;
}
function SignUpPage() {
  const { signUp } = useSignUp();
  const trackedSignupStart = useRef(false);
  const trackedSession = useRef<string | null>(null);

  useEffect(() => {
    if (trackedSignupStart.current) return;
    trackedSignupStart.current = true;
    trackEvent('signup_started');
  }, []);

  useEffect(() => {
    const sessionId = signUp?.createdSessionId;
    if (signUp?.status !== 'complete' || !sessionId || trackedSession.current === sessionId) return;

    const storageKey = `mwedi:account-completed:${sessionId}`;
    try {
      if (window.sessionStorage.getItem(storageKey)) {
        trackedSession.current = sessionId;
        return;
      }
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // In-memory deduplication below still protects this mounted page.
    }

    trackedSession.current = sessionId;
    trackEvent('account_completed');
  }, [signUp?.createdSessionId, signUp?.status]);

  return <div className="auth-screen"><div className="auth-ornament"><Brand/></div><div className="auth-panel"><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></div></div>;
}

function ClerkCacheInvalidator() {
  const { addListener } = useClerk();
  const client = useQueryClient();
  useEffect(() => {
    let previous: string | null | undefined;
    const unsubscribe = addListener(({ user }) => {
      const next = user?.id ?? null;
      if (previous !== undefined && previous !== next) client.clear();
      previous = next;
    });
    return unsubscribe;
  }, [addListener, client]);
  return null;
}

function LoadingScreen({ label = 'Gathering your projects…' }: { label?: string }) {
  return <div className="loading-screen"><div className="loading-spool"><span/></div><p>{label}</p><div className="skeleton-line"/></div>;
}

type Craft = 'yarn' | 'sewing';
const homePaths: Record<Craft, string> = { yarn: '/dashboard', sewing: '/sewing' };

// If the craft switches can't be read, every page opens as it did before the
// Sewing room, with yarn on, instead of waiting or locking the maker out.
function useCrafts() {
  return useGetMyCrafts({ query: {
    queryKey: getGetMyCraftsQueryKey(),
    staleTime: 5 * 60 * 1000,
    retry: false,
    // Pages mount under the craft gate, so a refetch on mount after a failed
    // read would put the gate back into loading and mount them again.
    refetchOnMount: false,
    retryOnMount: false,
    select: (crafts): Crafts | undefined => (typeof crafts?.yarn === 'boolean' ? crafts : undefined),
  } });
}

function PrivateRoute({ children, craft = 'yarn' }: { children: ReactNode; craft?: Craft }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <LoadingScreen label="Opening your workspace…"/>;
  if (!isSignedIn) return <Redirect to="/"/>;
  return <CraftGate craft={craft}>{children}</CraftGate>;
}

// Each page belongs to one craft. A page for a craft the maker has turned
// off sends them to the home they do use.
function CraftGate({ children, craft }: { children: ReactNode; craft: Craft }) {
  const crafts = useCrafts();
  if (crafts.isLoading) return <LoadingScreen label="Opening your workspace…"/>;
  if (!crafts.data) return <>{children}</>;
  if (crafts.data.needsChoice) return <CraftChoicePage/>;
  if (!crafts.data[craft]) return <Redirect to={homePaths[craft === 'yarn' ? 'sewing' : 'yarn']}/>;
  return <>{children}</>;
}

function CraftChoicePage() {
  const client = useQueryClient();
  const [, setLocation] = useLocation();
  const save = useUpdateMyCrafts();
  const choose = (choice: { yarn: boolean; sewing: boolean }) => save.mutate({ data: choice }, {
    onSuccess: (crafts) => {
      client.setQueryData(getGetMyCraftsQueryKey(), crafts);
      setLocation(homePaths[crafts.yarn ? 'yarn' : 'sewing']);
    },
  });
  const options = [
    { key: 'yarn', title: 'Yarn crafts', detail: 'Crochet and knitting', icon: <Palette size={22}/>, choice: { yarn: true, sewing: false } },
    { key: 'sewing', title: 'Sewing', detail: 'Fabric and garments', icon: <Scissors size={22}/>, choice: { yarn: false, sewing: true } },
    { key: 'both', title: 'Both', detail: 'Switch between them any time', icon: <Layers3 size={22}/>, choice: { yarn: true, sewing: true } },
  ];
  return <div className="auth-screen craft-choice-screen"><div className="auth-ornament"><Brand/></div>
    <div className="craft-choice loom-card">
      <h1 className="serif">What do you make?</h1>
      <div className="craft-choice-options">
        {options.map((option) => <button key={option.key} type="button" className="craft-choice-option" onClick={() => choose(option.choice)} disabled={save.isPending} data-testid={`button-craft-choice-${option.key}`}>
          {option.icon}<span><b>{option.title}</b><small>{option.detail}</small></span><ArrowRight size={17}/>
        </button>)}
      </div>
      <p className="craft-choice-note">You can turn crafts on or off later in Settings.</p>
      {save.isError && <p className="mutation-error" role="alert">We couldn’t save that just now. Please try again.</p>}
    </div>
  </div>;
}

const portalTitles = { dashboard: 'Overview', projects: 'My projects', stash: 'Yarn stash', reviews: 'Name reviews', sewing: 'Overview', sewingProjects: 'Projects', fabric: 'Fabric stash', patterns: 'Patterns', tools: 'Tools', yarnTools: 'Tools' };
const sewingPages = new Set<keyof typeof portalTitles>(['sewing', 'sewingProjects', 'fabric', 'patterns', 'tools']);
const homeNames: Record<Craft, string> = { yarn: 'Yarn studio', sewing: 'Sewing room' };

// True from the moment a project on screen turns Finished until the maker
// closes the finish-up prompt. Opening an already-finished project doesn't count.
function useFinishUp(status: string | undefined, startOpen = false) {
  const [open, setOpen] = useState(startOpen);
  const last = useRef(status);
  useEffect(() => {
    if (status === 'completed' && last.current !== undefined && last.current !== 'completed') setOpen(true);
    if (status !== 'completed') setOpen(false);
    last.current = status;
  }, [status]);
  return [open && status === 'completed', () => setOpen(false)] as const;
}

function PortalLayout({ children, active }: { children: ReactNode; active: keyof typeof portalTitles }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useUser();
  const { signOut } = useClerk();
  const displayName = user?.firstName || user?.username || 'Maker';
  const initials = displayName.slice(0, 1).toUpperCase();
  const reviewAccess = useGetCatalogReviewAccess({ query: { queryKey: getGetCatalogReviewAccessQueryKey(), staleTime: 5 * 60 * 1000 } });
  const crafts = useCrafts().data;
  const appearance = useAppearance();
  const home: Craft = sewingPages.has(active) ? 'sewing' : 'yarn';
  return <div className={`portal-shell home-${home}`}>
    <RoomBackdrop/>
    <aside className={`side-rail ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="rail-brand"><Brand light/><button className="rail-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation" data-testid="button-close-navigation"><X size={19}/></button></div>
      {crafts?.yarn && crafts.sewing && <nav className="home-switcher" aria-label="Choose a home">
        {(['yarn', 'sewing'] as const).map((craft) => <Link key={craft} href={homePaths[craft]} className={home === craft ? 'selected' : ''} aria-current={home === craft ? 'page' : undefined} data-testid={`link-home-${craft}`}>{homeNames[craft]}</Link>)}
      </nav>}
      <nav className="rail-nav">
        {home === 'yarn' ? <>
          <Link href="/dashboard" className={`rail-link ${active === 'dashboard' ? 'selected' : ''}`} data-testid="link-dashboard"><span>Overview</span></Link>
          <Link href="/projects" className={`rail-link ${active === 'projects' ? 'selected' : ''}`} data-testid="link-projects"><span>My projects</span></Link>
          <Link href="/stash" className={`rail-link ${active === 'stash' ? 'selected' : ''}`} data-testid="link-stash"><span>Yarn stash</span></Link>
          <Link href="/tools" className={`rail-link ${active === 'yarnTools' ? 'selected' : ''}`} data-testid="link-yarn-tools"><span>Tools</span></Link>
          {reviewAccess.data?.reviewer && <Link href="/reviews" className={`rail-link ${active === 'reviews' ? 'selected' : ''}`} data-testid="link-reviews"><span>Name reviews</span></Link>}
        </> : <>
          <Link href="/sewing" className={`rail-link ${active === 'sewing' ? 'selected' : ''}`} data-testid="link-sewing-overview"><span>Overview</span></Link>
          <Link href="/sewing/projects" className={`rail-link ${active === 'sewingProjects' ? 'selected' : ''}`} data-testid="link-sewing-projects"><span>Projects</span></Link>
          <Link href="/sewing/fabric" className={`rail-link ${active === 'fabric' ? 'selected' : ''}`} data-testid="link-fabric"><span>Fabric stash</span></Link>
          <Link href="/sewing/patterns" className={`rail-link ${active === 'patterns' ? 'selected' : ''}`} data-testid="link-patterns"><span>Patterns</span></Link>
          <Link href="/sewing/tools" className={`rail-link ${active === 'tools' ? 'selected' : ''}`} data-testid="link-tools"><span>Tools</span></Link>
        </>}
      </nav>
      <div className="rail-bottom"><ProfileMenu initials={initials} displayName={displayName} crafts={crafts} appearance={appearance} onSignOut={() => signOut({ redirectUrl: basePath || '/' })}/></div>
    </aside>
    {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" data-testid="button-dismiss-navigation"/>}
    <main className="portal-main">
      <header className="portal-topbar"><button className="menu-toggle" onClick={() => setMobileOpen(true)} aria-label="Open navigation" data-testid="button-open-navigation"><Menu size={21}/></button><div className="breadcrumbs"><span>Mwedi Threads</span><i>/</i><b>{portalTitles[active]}</b></div><div className="topbar-end"><span className="today-label">{new Intl.DateTimeFormat('en', { weekday: 'short', month: 'long', day: 'numeric' }).format(new Date())}</span><span className="top-avatar">{initials}</span></div></header>
      <div className="portal-content appear">{children}</div>
    </main>
  </div>;
}

const appearanceOptions: { value: AppearanceChoice; label: string }[] = [
  { value: 'system', label: 'Match computer' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function ProfileMenu({ initials, displayName, crafts, appearance, onSignOut }: { initials: string; displayName: string; crafts: Crafts | undefined; appearance: ReturnType<typeof useAppearance>; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const save = useUpdateMyCrafts();
  const saveCurrency = useUpdateMyCurrency();
  const chooseCurrency = (currency: Currency) =>
    saveCurrency.mutate({ data: { currency } }, { onSuccess: (saved) => client.setQueryData(getGetMyCraftsQueryKey(), saved) });
  // The last craft that's on can't be turned off, so there is always a home.
  const toggle = (craft: Craft) => {
    if (!crafts) return;
    const next = { yarn: crafts.yarn, sewing: crafts.sewing, [craft]: !crafts[craft] };
    if (!next.yarn && !next.sewing) return;
    save.mutate({ data: next }, { onSuccess: (saved) => client.setQueryData(getGetMyCraftsQueryKey(), saved) });
  };
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  return <div className="profile-menu" ref={menuRef}>
    {open && <div className="profile-menu-list" role="menu">
      <div className="menu-settings">
        <div className="menu-settings-heading">Settings</div>
        {crafts && <div role="group" aria-labelledby="menu-crafts-label">
        <div className="menu-settings-label" id="menu-crafts-label">My crafts</div>
        {(['yarn', 'sewing'] as const).map((craft) => {
          const on = crafts[craft];
          const locked = on && !(craft === 'yarn' ? crafts.sewing : crafts.yarn);
          return <button key={craft} type="button" role="menuitemcheckbox" aria-checked={on} className="menu-switch" onClick={() => toggle(craft)} disabled={locked || save.isPending} title={locked ? 'Keep at least one craft on' : undefined} data-testid={`switch-craft-${craft}`}>
            <span>{craft === 'yarn' ? 'Yarn' : 'Sewing'}</span><span className={`switch-track${on ? ' on' : ''}`} aria-hidden="true"><i/></span>
          </button>;
        })}
        </div>}
        {crafts && <div>
          <label className="menu-settings-label" htmlFor="menu-currency" style={{ display: 'block' }}>Currency</label>
          <select id="menu-currency" className="menu-currency" value={crafts.currency} onChange={(event) => chooseCurrency(event.target.value as Currency)} disabled={saveCurrency.isPending} data-testid="select-currency">
            {currencies.map((option) => <option key={option.value} value={option.value}>{option.label} ({option.value})</option>)}
          </select>
        </div>}
        <div role="radiogroup" aria-labelledby="menu-appearance-label">
          <div className="menu-settings-label" id="menu-appearance-label">Appearance</div>
          <div className="appearance-choice">
            {appearanceOptions.map((option) => <button key={option.value} type="button" role="menuitemradio" aria-checked={appearance.choice === option.value} className={appearance.choice === option.value ? 'selected' : ''} onClick={() => appearance.choose(option.value)} data-testid={`button-appearance-${option.value}`}>{option.label}</button>)}
          </div>
        </div>
      </div>
      <button type="button" role="menuitem" onClick={onSignOut} data-testid="button-sign-out"><LogOut size={16}/> Sign out</button>
    </div>}
    <button type="button" className="profile-chip" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="button-profile-menu"><span className="profile-initial">{initials}</span><span className="profile-name">{displayName}</span><ChevronUp size={16}/></button>
  </div>;
}

function PageHeading({ overline, title, subtitle, action }: { overline?: string; title: ReactNode; subtitle?: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{overline ? <div className="eyebrow"><span className="eyebrow-stitch"/>{overline}</div> : null}<h1 className="page-title serif">{title}</h1>{subtitle ? <p>{subtitle}</p> : null}</div>{action}</div>;
}

function QueryProblem({ retry, message = 'We couldn’t gather this just now.' }: { retry: () => void; message?: string }) {
  return <div className="query-problem"><span><CircleHelp size={20}/></span><h3>Something went wrong</h3><p>{message} Your work is safe. Please try again.</p><button className="button button-outline" onClick={retry} data-testid="button-retry">Try again <ArrowRight size={16}/></button></div>;
}

function progressSummary(progress: { createdAt: string }[]): string {
  if (!progress.length) return 'No notes yet';
  const last = progress.reduce((latest, entry) => (entry.createdAt > latest ? entry.createdAt : latest), progress[0].createdAt);
  const day = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(last));
  return `${progress.length} ${progress.length === 1 ? 'note' : 'notes'} · last one ${day}`;
}

function StatusPill({ status }: { status: ProjectStatus }) {
  const labels: Record<ProjectStatus, string> = { planning: 'Planning', in_progress: 'In progress', paused: 'On pause', completed: 'Finished' };
  return <span className={`status-pill status-${status}`} data-testid={`status-project-${status}`}>{status === 'completed' && <Check size={12}/>} {labels[status]}</span>;
}

function StarButton({ project, className = '' }: { project: Project; className?: string }) {
  const client = useQueryClient();
  const star = useStarProject();
  const unstar = useUnstarProject();
  const refresh = {
    onSettled: () => {
      void client.invalidateQueries({ queryKey: getGetProjectsQueryKey() });
      void client.invalidateQueries({ queryKey: getGetProjectQueryKey(project.id) });
      void client.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
    },
  };
  const toggle = () => {
    if (project.starred) unstar.mutate({ projectId: project.id }, refresh);
    else star.mutate({ projectId: project.id }, refresh);
  };
  const label = project.starred ? `Remove star from ${project.title}` : `Star ${project.title}`;
  return <button type="button" className={`star-button${project.starred ? ' is-starred' : ''}${className ? ` ${className}` : ''}`} aria-pressed={project.starred} aria-label={label} title={project.starred ? 'Starred' : 'Star this project'} onClick={toggle} disabled={star.isPending || unstar.isPending} data-testid={`button-star-${project.id}`}><Star size={16} fill={project.starred ? 'currentColor' : 'none'}/></button>;
}

const statusLabels: Record<ProjectStatus, string> = { planning: 'Planning', in_progress: 'In progress', paused: 'On pause', completed: 'Finished' };

// A project on a board (#119): its photo, or its name in a craft font, pinned
// at a slight tilt, with the status underneath.
// The picture on a yarn project's card: the note photo the maker picked, or
// the project's name until they pick one.
function YarnCardArt({ project, className = '', pinned = false }: { project: Project; className?: string; pinned?: boolean }) {
  return project.cardPhotoEntryId
    ? <span className={pinned ? 'detail-pinned-photo' : `board-tile-photo ${className}`} data-testid={`img-card-photo-${project.id}`}><img src={`/api/projects/${project.id}/progress/${project.cardPhotoEntryId}/photo`} alt={project.title}/></span>
    : <NameTile name={project.title} craft={project.craft === 'knitting' ? 'knitting' : 'crochet'} className={className}/>;
}

function ProjectCard({ project }: { project: Project }) {
  const style = { '--tilt': `${tiltFor(project.title)}deg` } as CSSProperties;
  return <div className="board-tile-wrap" style={style}><StarButton project={project} className="card-star"/><Link href={`/projects/${project.id}`} className="board-tile" data-testid={`card-project-${project.id}`}>
    <YarnCardArt project={project} className={`board-tile-art board-shape-${nameHash(project.title) % 3}`}/>
    <h3 className="visually-hidden">{project.title}</h3>
    <span className="board-tile-meta"><span className={`board-status board-status-${project.status}`}>{statusLabels[project.status]}</span>{project.status !== 'completed' && project.completionPercent > 0 && <span>{project.completionPercent}%</span>}</span>
  </Link></div>;
}

// "Big Twist & Lion Brand", or "A, B & C" for three or more.
// Two tied brands fit side by side; with more, the card names the first and
// counts the rest in the line below.
function joinBrands(brands: string[]) {
  if (brands.length > 2) return brands[0];
  return brands.length < 2 ? brands[0] ?? '' : `${brands[0]} & ${brands[1]}`;
}

function brandDetail(brands: string[], projects: number) {
  const on = `On ${projects} ${projects === 1 ? 'project' : 'projects'}${brands.length > 1 ? ' each' : ''}`;
  return brands.length > 2 ? `${on}, tied with ${brands.length - 1} more` : on;
}

function YarnStats({ brands, brandProjects, averageDays }: { brands: string[]; brandProjects: number; averageDays: number | null }) {
  const brandBody = <><span className="stat-label">Most-used yarn brand</span><strong data-testid="text-top-yarn-brand" title={brands.join(', ')}>{brands.length ? joinBrands(brands) : '—'}</strong>{brands.length > 0 && <span className="stat-detail">{brandDetail(brands, brandProjects)}</span>}</>;
  return <section className="stat-row stat-row-second" aria-label="Yarn and finishing stats">
    {/* A single brand opens My projects searched for it; a tie has no one brand to search. */}
    {brands.length === 1
      ? <Link href={`/projects?search=${encodeURIComponent(brands[0])}`} className="stat-card stat-card-brand stat-card-active" data-testid="link-stat-top-brand">{brandBody}</Link>
      : <div className="stat-card stat-card-brand stat-card-active" data-testid="card-stat-top-brand">{brandBody}</div>}
    <div className="stat-card stat-card-all" data-testid="card-stat-average-days"><span className="stat-label">Average days to finish</span><strong data-testid="text-average-days">{averageDays ?? '—'}</strong>{averageDays !== null && <span className="stat-detail">From start date to finish date</span>}</div>
  </section>;
}

function DashboardPage() {
  const query = useGetDashboard({ query: { queryKey: getGetDashboardQueryKey() } });
  const data = query.data;
  const { user } = useUser();
  const name = user?.firstName || 'maker';
  const onTheHook = data ? [...data.recentProjects].sort((a, b) => Number(b.status === 'in_progress') - Number(a.status === 'in_progress')) : [];
  const pickUp = data?.recentProjects.find((project) => project.status === 'in_progress');
  return <PortalLayout active="dashboard">
    <OverviewGreeting name={name} newProject={<Link href="/projects/new" className="button button-primary" data-testid="link-new-project"><Plus size={17}/> New project</Link>}>
      {data && <>
        <Link href="/projects" data-testid="link-stat-all">{data.totalProjects} {data.totalProjects === 1 ? 'project' : 'projects'}</Link>
        <Link href="/projects?status=in_progress" data-testid="link-stat-in-progress">{data.activeProjects} in progress</Link>
        <Link href="/projects?status=completed" data-testid="link-stat-finished">{data.completedProjects} finished</Link>
      </>}
    </OverviewGreeting>
    <div className="overview-top">
      <WeeklyGoalCard studio="yarn"/>
      {pickUp && <PinnedSwatch tilt={-1.5} pin={0} tone={0} className="pick-up" testId="card-pick-up">
        <small>Pick up where you left off</small>
        <Link href={`/projects/${pickUp.id}`} className="pick-up-title" data-testid="link-pick-up">{pickUp.title}{pickUp.counter > 0 ? <> · row {pickUp.counter}</> : <> · {pickUp.completionPercent}%</>}</Link>
      </PinnedSwatch>}
    </div>
    {query.isLoading ? <div className="dashboard-loading"><div className="stat-skeleton"/><div className="stat-skeleton"/><div className="stat-skeleton"/></div> : query.isError || !data ? <QueryProblem retry={() => query.refetch()}/> : <>
      <StitchDivider/>
      <section className="overview-notes" aria-labelledby="overview-notes-title">
        <h2 className="serif" id="overview-notes-title">Notes</h2>
        {data.recentProgress.length ? <div className="note-swatches">{data.recentProgress.slice(0, 4).map((item, index) => <PinnedSwatch key={`${item.projectId}-${item.createdAt}`} tilt={[-1.5, 1, -0.5, 1.5][index]} pin={index} tone={index}>
          <Link href={`/projects/${item.projectId}`} className="note-swatch" data-testid={`link-progress-note-${index}`}><b>{item.projectTitle}</b><span>{item.notes}</span><small>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(item.createdAt))} · now {item.completionPercent}%</small></Link>
        </PinnedSwatch>)}</div> : <p className="overview-empty">No notes yet. Notes you add on a project show up here.</p>}
      </section>
      <StitchDivider/>
      <section className="overview-board" aria-labelledby="overview-board-title">
        <div className="section-heading"><h2 className="serif" id="overview-board-title">On the hook</h2><Link href="/projects" className="quiet-link" data-testid="link-view-all-projects">All projects <ArrowRight size={15}/></Link></div>
        {onTheHook.length ? <div className="floating-board floating-board-row">{onTheHook.slice(0, 5).map((project) => <ProjectCard key={project.id} project={project}/>)}</div> : <EmptyProjects compact/>}
      </section>
      <StitchDivider/>
      <YarnStats brands={data.mostUsedYarnBrands} brandProjects={data.mostUsedYarnBrandProjects} averageDays={data.averageDaysToFinish}/>
      <DashboardCharts charts={data.charts}/>
    </>}
  </PortalLayout>;
}

// The Overview's greeting: "Evening, Ngwe." with the room's counts as links.
function OverviewGreeting({ name, newProject, children }: { name: string; newProject: ReactNode; children?: ReactNode }) {
  return <div className="overview-greeting">
    <div>
      <h1 className="page-title serif">{greetingFor()}, {name}.</h1>
      <p className="overview-counts">{children}</p>
    </div>
    {newProject}
  </div>;
}

function EmptyProjects({ compact = false }: { compact?: boolean }) {
  return <div className={`empty-projects ${compact ? 'empty-compact' : ''}`}><h3>No projects yet</h3><p>Add your first project to start tracking it.</p><Link href="/projects/new" className="button button-primary" data-testid="link-create-first-project"><Plus size={16}/> Start a project</Link></div>;
}

const projectStatuses: ProjectStatus[] = ['planning', 'in_progress', 'paused', 'completed'];

// Word filters above a board (#119): All, each status and Starred, the one
// you're on underlined with a running stitch.
function StatusWords({ status, onStatus, starred, onStarred, statuses = projectStatuses }: { status: string; onStatus: (value: string) => void; starred?: boolean; onStarred?: (value: boolean) => void; statuses?: ProjectStatus[] }) {
  const word = (label: string, selected: boolean, onClick: () => void, testId: string) => <button key={testId} type="button" className={`status-word${selected ? ' selected' : ''}`} aria-pressed={selected} onClick={onClick} data-testid={testId}>{label}</button>;
  return <div className="status-words" role="group" aria-label="Show projects">
    {word('All', !status && !starred, () => { onStatus(''); onStarred?.(false); }, 'button-status-all')}
    {statuses.map((value) => word(statusLabels[value], status === value, () => onStatus(status === value ? '' : value), `button-status-${value}`))}
    {onStarred && word('Starred', Boolean(starred), () => onStarred(!starred), 'button-starred-filter')}
  </div>;
}

function ProjectsPage() {
  // The Overview's yarn brand card links here with ?search= already filled in.
  const urlSearch = new URLSearchParams(useSearch()).get('search') ?? '';
  const [search, setSearch] = useState(urlSearch);
  // The status filter lives in the URL, so the Overview stat cards and chart bars can link straight to it.
  const [, setLocation] = useLocation();
  const urlStatus = new URLSearchParams(useSearch()).get('status') ?? '';
  const status = projectStatuses.includes(urlStatus as ProjectStatus) ? urlStatus : '';
  const setStatus = (value: string) => setLocation(value ? `/projects?status=${value}` : '/projects', { replace: true });
  const [craft, setCraft] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);
  const [sort, setSort] = useSavedSort('mwedi:projects-sort', projectSorts);
  const params = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status ? { status: status as ProjectStatus } : {}),
    ...(craft ? { craft: craft as 'knitting' | 'crochet' } : {}),
    ...(starredOnly ? { starred: true } : {}),
  };
  const clearFilters = () => { setSearch(''); setStatus(''); setCraft(''); setStarredOnly(false); };
  const query = useGetProjects(params, { query: { queryKey: getGetProjectsQueryKey(params) } });
  return <PortalLayout active="projects">
    <PageHeading title="My projects" action={<Link href="/projects/new" className="button button-primary" data-testid="link-add-project"><Plus size={17}/> Add a project</Link>}/>
    <StatusWords status={status} onStatus={setStatus} starred={starredOnly} onStarred={setStarredOnly}/>
    <div className="catalog-tools">
      <label className="search-box"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, pattern or yarn…" aria-label="Search projects" data-testid="input-search-projects"/>{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search" data-testid="button-clear-search"><X size={15}/></button>}</label>
      <label className="select-wrap"><select aria-label="Filter by craft" value={craft} onChange={(event) => setCraft(event.target.value)} data-testid="select-craft-filter"><option value="">Every craft</option><option value="knitting">Knitting</option><option value="crochet">Crochet</option></select><ChevronDown size={14}/></label>
      <label className="select-wrap"><ArrowUpDown size={15}/><select aria-label="Sort projects" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} data-testid="select-project-sort">{projectSorts.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
      {(search || status || craft || starredOnly) && <button className="clear-filters" onClick={clearFilters} data-testid="button-clear-filters">Clear filters</button>}
    </div>
    <div className="catalog-result-caption">{query.data ? <><b>{query.data.length}</b> {query.data.length === 1 ? 'project' : 'projects'}</> : null}</div>
    {query.isLoading ? <div className="project-card-grid">{[0, 1, 2].map((item) => <div className="card-skeleton" key={item}/>)}</div> : query.isError ? <QueryProblem retry={() => query.refetch()}/> : query.data?.length ? <div className="floating-board">{sortProjects(query.data, sort).map((project) => <ProjectCard key={project.id} project={project}/>)}</div> : starredOnly && !search && !status && !craft ? <div className="no-results"><Star size={23}/><h3>No starred projects yet</h3><p>Tap the star on any project to keep your favorites here.</p><button className="button button-outline" onClick={clearFilters} data-testid="button-reset-filters">Show all projects</button></div> : search || status || craft || starredOnly ? <div className="no-results"><Search size={23}/><h3>No projects match</h3><p>Try a different search or clear a filter.</p><button className="button button-outline" onClick={clearFilters} data-testid="button-reset-filters">Reset filters</button></div> : <EmptyProjects/>}
  </PortalLayout>;
}

type ProjectDatePrecision = Project['startedAtPrecision'];

function dateForProjectForm(value: string | null | undefined, precision: ProjectDatePrecision): string {
  if (!value) return '';
  return precision === 'month' ? value.slice(0, 7) : value.slice(0, 10);
}

function dateForProjectApi(value: string, precision: ProjectDatePrecision): string | null {
  if (!value) return null;
  return precision === 'month' ? `${value.slice(0, 7)}-01` : value;
}

function formatProjectDate(value: string | null | undefined, precision: ProjectDatePrecision): string {
  if (!value) return '';
  const [year, month, day] = value.slice(0, 10).split('-');
  if (!year || !month) return value;
  return precision === 'month'
    ? `${month}/${year.slice(-2)}`
    : `${month}/${day}/${year.slice(-2)}`;
}

function yarnSummary(project: Project): string {
  const [first, ...rest] = project.yarns;
  if (!first) return project.yarn || '';
  return rest.length ? `${describeProjectYarn(first)} + ${rest.length} more` : describeProjectYarn(first);
}

function ProjectYarnList({ project }: { project: Project }) {
  if (!project.yarns.length) return <>{project.yarn || 'Not added yet'}</>;
  return <ul className="project-yarn-list" data-testid="list-project-yarns">{project.yarns.map((yarn) => <li key={yarn.id}>
    {yarn.heldTogether && <span className="held-mark">Held with the yarn above</span>}
    <span className="project-yarn-name"><ColorDot color={yarn.generalColor}/>{yarn.stashYarnId ? <Link href={`/stash/${yarn.stashYarnId}`}>{describeProjectYarn(yarn)}</Link> : describeProjectYarn(yarn)}</span>
    {yarn.skeinsUsed !== null && <span className="project-yarn-skeins">{yarn.skeinsUsed} {yarn.skeinsUsed === 1 ? 'skein' : 'skeins'} used</span>}
  </li>)}</ul>;
}

type DesignerMode = 'name' | 'website';

function isHttpWebsiteUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function DesignerEntry({
  form,
  mode,
  onModeChange,
  onPreview,
  onClearPreview,
  isPreviewing,
  message,
  prefix,
}: {
  form: UseFormReturn<ProjectFormValues>;
  mode: DesignerMode;
  onModeChange: (mode: DesignerMode) => void;
  onPreview: () => void;
  onClearPreview: () => void;
  isPreviewing: boolean;
  message: string;
  prefix: 'create' | 'edit';
}) {
  const pageTitle = form.watch('designerPageTitle');
  const websiteRegistration = form.register('designerWebsite', {
    validate: (value) => mode !== 'website' || !value || isHttpWebsiteUrl(value) || 'Enter a website link starting with http:// or https://.',
  });

  const inputId = mode === 'name' ? `${prefix}-pattern-designer` : `${prefix}-designer-website`;
  return <div className="field-block designer-entry field-wide">
    <label htmlFor={inputId}>Designer</label>
    <div className="designer-row">
      <div className="designer-mode-switch" role="group" aria-label="Designer entry option">
        <button type="button" aria-pressed={mode === 'name'} className={mode === 'name' ? 'selected' : ''} onClick={() => onModeChange('name')} data-testid={`button-${prefix}-designer-name`}>Name</button>
        <button type="button" aria-pressed={mode === 'website'} className={mode === 'website' ? 'selected' : ''} onClick={() => onModeChange('website')} data-testid={`button-${prefix}-designer-website`}>Website link</button>
      </div>
      {mode === 'name' ? (
        <input id={inputId} placeholder="Who made the pattern?" {...form.register('patternDesigner')} data-testid={prefix === 'create' ? 'input-pattern-designer' : 'input-edit-designer'}/>
      ) : <>
        <input id={inputId} type="url" autoCapitalize="none" autoCorrect="off" placeholder="https://example.com" {...websiteRegistration} onChange={(event) => { void websiteRegistration.onChange(event); form.setValue('designerPageTitle', '', { shouldDirty: true }); form.setValue('patternDesigner', '', { shouldDirty: true }); onClearPreview(); }} data-testid={`input-${prefix}-designer-website`}/>
        <button type="button" className="button button-outline designer-preview-button" onClick={onPreview} disabled={isPreviewing} data-testid={`button-${prefix}-preview-designer-title`}>{isPreviewing ? 'Previewing…' : 'Preview page title'}</button>
      </>}
    </div>
    {mode === 'website' && <>
      {form.formState.errors.designerWebsite?.message && <p className="field-error" role="alert">{form.formState.errors.designerWebsite.message}</p>}
      <input type="hidden" {...form.register('designerPageTitle')}/>
      {pageTitle && <div className="designer-page-preview" role="status" data-testid="designer-page-title-preview"><span>Page title preview</span><strong>{pageTitle}</strong></div>}
      {message && <p className="designer-preview-message" role="status">{message}</p>}
    </>}
  </div>;
}

type ProjectFormValues = {
  title: string; craft: 'knitting' | 'crochet'; status: ProjectStatus;
  description: string; patternName: string; patternDesigner: string;
  designerWebsite: string; designerPageTitle: string;
  tools: string; hookSize: HookSize | ''; hasSecondHook: boolean; secondHookSize: HookSize | '';
  needleSize: NeedleSize | ''; needleType: NeedleType | ''; needleCableLength: CableLength | '';
  hasSecondNeedle: boolean;
  secondNeedleSize: NeedleSize | ''; secondNeedleType: NeedleType | ''; secondNeedleCableLength: CableLength | '';
  startedAt: string; startedAtPrecision: ProjectDatePrecision;
  targetDate: string; targetDatePrecision: ProjectDatePrecision;
  completedAt: string; completedAtPrecision: ProjectDatePrecision;
};

type HookSize = NonNullable<CreateProject['hookSize']>;
const crochetHookSizes = Object.values(CrochetHookSize) as HookSize[];

function hooksForApi(values: ProjectFormValues) {
  const crochet = values.craft === 'crochet';
  return {
    hookSize: crochet ? values.hookSize || null : null,
    secondHookSize: crochet && values.hasSecondHook ? values.secondHookSize || null : null,
  };
}

function HookFields({ form, idPrefix, children }: { form: UseFormReturn<ProjectFormValues>; idPrefix: 'project' | 'edit'; children?: ReactNode }) {
  const testId = (name: string) => `select-${idPrefix === 'edit' ? 'edit-' : ''}${name}`;
  const sizeOptions = <><option value="">Choose a hook size</option>{crochetHookSizes.map((hookSize) => <option key={hookSize} value={hookSize}>{hookSize}</option>)}</>;
  return <>
    <div className="field-block"><label htmlFor={`${idPrefix}-hook-size`}>Hook size</label><select id={`${idPrefix}-hook-size`} {...form.register('hookSize')} data-testid={testId('crochet-hook-size')}>{sizeOptions}</select>{children}</div>
    {form.watch('hasSecondHook')
      ? <div className="field-block"><div className="hook-label-row"><label htmlFor={`${idPrefix}-second-hook-size`}>Second hook</label><button type="button" className="needle-remove" onClick={() => form.setValue('hasSecondHook', false)} data-testid={`button-${idPrefix}-remove-second-hook`}>Remove</button></div><select id={`${idPrefix}-second-hook-size`} {...form.register('secondHookSize')} data-testid={testId('second-hook-size')}>{sizeOptions}</select></div>
      : <button type="button" className="button button-quiet needle-add field-wide" onClick={() => form.setValue('hasSecondHook', true)} data-testid={`button-${idPrefix}-add-second-hook`}><Plus size={15}/> Add a second hook</button>}
  </>;
}

type NeedleSize = NonNullable<CreateProject['needleSize']>;
type NeedleType = NonNullable<CreateProject['needleType']>;
type CableLength = NonNullable<CreateProject['needleCableLength']>;
const needleSizes = Object.values(KnittingNeedleSize) as NeedleSize[];
const cableLengths = Object.values(NeedleCableLength) as CableLength[];
const needleTypeLabels: Record<NeedleType, string> = {
  straight: 'Straight', circular: 'Circular', double_pointed: 'Double-pointed', interchangeable: 'Interchangeable',
};
const needleHasCable = (type: NeedleType | '' | null | undefined) => type === 'circular' || type === 'interchangeable';
const emptyNeedleValues = {
  needleSize: '', needleType: '', needleCableLength: '', hasSecondNeedle: false,
  secondNeedleSize: '', secondNeedleType: '', secondNeedleCableLength: '',
} as const;

function needlesForApi(values: ProjectFormValues) {
  const knitting = values.craft === 'knitting';
  const second = knitting && values.hasSecondNeedle;
  return {
    needleSize: knitting ? values.needleSize || null : null,
    needleType: knitting ? values.needleType || null : null,
    needleCableLength: knitting && needleHasCable(values.needleType) ? values.needleCableLength || null : null,
    secondNeedleSize: second ? values.secondNeedleSize || null : null,
    secondNeedleType: second ? values.secondNeedleType || null : null,
    secondNeedleCableLength: second && needleHasCable(values.secondNeedleType) ? values.secondNeedleCableLength || null : null,
  };
}

function needleValuesFromProject(project: Project): Pick<ProjectFormValues, keyof typeof emptyNeedleValues> {
  return {
    needleSize: project.needleSize || '', needleType: project.needleType || '', needleCableLength: project.needleCableLength || '',
    hasSecondNeedle: Boolean(project.secondNeedleSize || project.secondNeedleType),
    secondNeedleSize: project.secondNeedleSize || '', secondNeedleType: project.secondNeedleType || '', secondNeedleCableLength: project.secondNeedleCableLength || '',
  };
}

function describeNeedle(size: string | null, type: NeedleType | null, cable: string | null) {
  const kind = type ? needleTypeLabels[type] + (needleHasCable(type) && cable ? `, ${cable}` : '') : '';
  return [size, kind].filter(Boolean).join(' · ');
}

function NeedleFields({ form, idPrefix }: { form: UseFormReturn<ProjectFormValues>; idPrefix: string }) {
  const testId = (name: string) => `select-${idPrefix === 'edit' ? 'edit-' : ''}${name}`;
  const needle = (label: string, prefix: 'needle' | 'secondNeedle', remove?: () => void) => {
    const type = form.watch(`${prefix}Type`);
    const name = prefix === 'needle' ? 'needle' : 'second-needle';
    return <div className="yarn-group field-wide" data-testid={`group-${idPrefix}-${name}`}>
      <div className="yarn-group-heading"><b>{label}</b>{remove && <button type="button" className="needle-remove" onClick={remove} data-testid={`button-${idPrefix}-remove-second-needle`}>Remove</button>}</div>
      <div className="yarn-trifold">
        <div className="field-block"><label htmlFor={`${idPrefix}-${name}-size`}>Size</label><select id={`${idPrefix}-${name}-size`} {...form.register(`${prefix}Size`)} data-testid={testId(`${name}-size`)}><option value="">Choose a size</option>{needleSizes.map((size) => <option key={size} value={size}>{size}</option>)}</select></div>
        <div className="field-block"><label htmlFor={`${idPrefix}-${name}-type`}>Type</label><select id={`${idPrefix}-${name}-type`} {...form.register(`${prefix}Type`)} data-testid={testId(`${name}-type`)}><option value="">Choose a type</option>{(Object.keys(needleTypeLabels) as NeedleType[]).map((option) => <option key={option} value={option}>{needleTypeLabels[option]}</option>)}</select></div>
        {needleHasCable(type) && <div className="field-block"><label htmlFor={`${idPrefix}-${name}-cable`}>Cable length</label><select id={`${idPrefix}-${name}-cable`} {...form.register(`${prefix}CableLength`)} data-testid={testId(`${name}-cable`)}><option value="">Choose a length</option>{cableLengths.map((length) => <option key={length} value={length}>{length}</option>)}</select></div>}
      </div>
    </div>;
  };
  return <>
    {needle('Needle', 'needle')}
    {form.watch('hasSecondNeedle')
      ? needle('Second needle', 'secondNeedle', () => form.setValue('hasSecondNeedle', false))
      : <button type="button" className="button button-quiet needle-add field-wide" onClick={() => form.setValue('hasSecondNeedle', true)} data-testid={`button-${idPrefix}-add-second-needle`}><Plus size={15}/> Add a second needle</button>}
  </>;
}

function ProjectFormPage() {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const create = useCreateProject();
  const previewTitle = usePreviewDesignerWebsiteTitle();
  const [designerMode, setDesignerMode] = useState<DesignerMode>('name');
  const [designerPreviewMessage, setDesignerPreviewMessage] = useState('');
  const [progressSettings, setProgressSettings] = useState<ProgressSettingsDraft>(defaultProgressSettings);
  const [showProgressSettingsError, setShowProgressSettingsError] = useState(false);
  const [yarns, setYarns] = useState<YarnDraft[]>([]);
  const [yarnsError, setYarnsError] = useState('');
  const form = useForm<ProjectFormValues>({
    defaultValues: { title: '', craft: 'knitting', status: 'planning', description: '', patternName: '', patternDesigner: '', designerWebsite: '', designerPageTitle: '', tools: '', hookSize: '', hasSecondHook: false, secondHookSize: '', ...emptyNeedleValues, startedAt: '', startedAtPrecision: 'day', targetDate: '', targetDatePrecision: 'day', completedAt: '', completedAtPrecision: 'day' },
  });
  const previewDesignerTitle = () => {
    const websiteUrl = form.getValues('designerWebsite').trim();
    if (!websiteUrl) {
      setDesignerPreviewMessage('Enter a website link first.');
      return;
    }
    setDesignerPreviewMessage('');
    previewTitle.mutate({ data: { websiteUrl } }, {
      onSuccess: (result) => {
        if (form.getValues('designerWebsite').trim() !== websiteUrl) return;
        form.setValue('designerWebsite', result.websiteUrl, { shouldDirty: true });
        form.setValue('designerPageTitle', result.pageTitle || '', { shouldDirty: true });
        form.setValue('patternDesigner', result.designerName, { shouldDirty: true });
        if (!result.pageTitle) setDesignerPreviewMessage('No page title was found. You can still save the link.');
      },
      onError: () => setDesignerPreviewMessage('We could not preview that website. Check the link and try again.'),
    });
  };
  const submit = form.handleSubmit((values) => {
    if (progressSettingsError(progressSettings)) {
      setShowProgressSettingsError(true);
      return;
    }
    const yarnList = yarnsForApi(yarns);
    setYarnsError(typeof yarnList === 'string' ? yarnList : '');
    if (typeof yarnList === 'string') return;
    const payload: CreateProject = {
      title: values.title.trim(), craft: values.craft, status: values.status,
      description: values.description || null, patternName: values.patternName || null,
      patternDesigner: values.patternDesigner.trim() || null,
      designerWebsite: designerMode === 'website' ? values.designerWebsite.trim() || null : null,
      designerPageTitle: designerMode === 'website' ? values.designerPageTitle.trim() || null : null,
      yarn: null,
      yarns: yarnList,
      tools: values.tools || null,
      ...hooksForApi(values),
      ...needlesForApi(values),
      startedAt: dateForProjectApi(values.startedAt, values.startedAtPrecision),
      startedAtPrecision: values.startedAtPrecision,
      targetDate: dateForProjectApi(values.targetDate, values.targetDatePrecision),
      targetDatePrecision: values.targetDatePrecision,
      ...progressSettingsForApi(progressSettings),
    };
    create.mutate({ data: payload }, {
      onSuccess: trackSuccessfulAction('project_created', (project: Project) => {
        void client.invalidateQueries({ queryKey: getGetProjectsQueryKey() });
        void client.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        void client.invalidateQueries({ queryKey: getGetStashYarnsQueryKey() });
        setLocation(`/projects/${project.id}`);
      }),
    });
  });
  return <PortalLayout active="projects">
    <Link href="/projects" className="back-link" data-testid="link-back-projects"><ArrowLeft size={16}/> Back to projects</Link>
    <PageHeading title="New project"/>
    <Form {...form}><form className="project-form loom-card" onSubmit={submit} noValidate>
      <div className="form-grid">
        <div className="field-block field-wide"><label htmlFor="project-title">Project name <b>*</b></label><input id="project-title" maxLength={160} placeholder="e.g. Juniper cardigan" {...form.register('title', { required: 'Give your project a name to get started.' })} data-testid="input-project-title"/>{form.formState.errors.title && <span className="field-error">{form.formState.errors.title.message}</span>}</div>
        <div className="field-block"><label htmlFor="project-craft">Craft</label><select id="project-craft" {...form.register('craft')} data-testid="select-project-craft"><option value="knitting">Knitting</option><option value="crochet">Crochet</option></select></div>
        <div className="field-block"><label htmlFor="project-status">Status</label><select id="project-status" {...form.register('status')} data-testid="select-project-status"><option value="planning">Planning</option><option value="in_progress">In progress</option><option value="paused">On pause</option><option value="completed">Finished</option></select></div>
        <ProgressMethodFields value={progressSettings} onChange={setProgressSettings} prefix="create" error={showProgressSettingsError ? progressSettingsError(progressSettings) : ''}/>
      </div>
      <div className="form-divider"><span>Pattern and materials</span><i/></div>
      <div className="form-grid">
        <div className="field-block"><label htmlFor="pattern-name">Pattern name</label><input id="pattern-name" placeholder="Pattern or source" {...form.register('patternName')} data-testid="input-pattern-name"/></div>
        <DesignerEntry form={form} mode={designerMode} onModeChange={(mode) => { setDesignerMode(mode); setDesignerPreviewMessage(''); }} onPreview={previewDesignerTitle} onClearPreview={() => setDesignerPreviewMessage('')} isPreviewing={previewTitle.isPending} message={designerPreviewMessage} prefix="create"/>
        <ProjectYarnsField value={yarns} onChange={(value) => { setYarns(value); setYarnsError(''); }} idPrefix="project" error={yarnsError}/>
        {form.watch('craft') === 'crochet' ? (
          <HookFields form={form} idPrefix="project"/>
        ) : (
          <NeedleFields form={form} idPrefix="project"/>
        )}
        <ProjectDateField id="project-start" label="Started on" value={form.watch('startedAt')} precision={form.watch('startedAtPrecision')} onValueChange={(value) => form.setValue('startedAt', value)} onPrecisionChange={(precision) => form.setValue('startedAtPrecision', precision)} testId="input-start-date"/>
        <ProjectDateField id="project-target" label="Aiming for (optional)" value={form.watch('targetDate')} precision={form.watch('targetDatePrecision')} onValueChange={(value) => form.setValue('targetDate', value)} onPrecisionChange={(precision) => form.setValue('targetDatePrecision', precision)} testId="input-target-date"/>
        <div className="field-block field-wide"><label htmlFor="project-description">Notes to future you</label><textarea id="project-description" rows={3} placeholder="What made you fall for this one?" {...form.register('description')} data-testid="input-project-description"/></div>
      </div>
      {create.isError && <p className="mutation-error" role="alert">We couldn't save that project just now. Your details are still here — please try again.</p>}
      <div className="form-actions"><Link href="/projects" className="button button-quiet" data-testid="link-cancel-project">Maybe later</Link><button type="submit" className="button button-primary" disabled={create.isPending} data-testid="button-save-project">{create.isPending ? 'Tucking it away…' : 'Save this project'}{!create.isPending && <ArrowRight size={16}/>}</button></div>
    </form></Form>
  </PortalLayout>;
}

function inferredDesignerName(websiteUrl: string): string {
  try {
    const hostname = new URL(websiteUrl).hostname.toLowerCase().replace(/^www\d*\./, '');
    const labels = hostname.split('.');
    const suffixes = new Set(['com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'io', 'co', 'uk', 'ca', 'au', 'nz', 'info', 'biz', 'dev', 'app', 'studio', 'shop', 'art']);
    const subdomains = new Set(['shop', 'store', 'blog', 'patterns']);
    const name = labels.find((label) => label && !suffixes.has(label) && !subdomains.has(label)) || labels[0];
    return name.split(/[-_]+/).filter(Boolean).map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`).join(' ') || websiteUrl;
  } catch {
    return websiteUrl.replace(/^[a-z]+:\/\/(?:www\.)?/i, '').split(/[/?#]/)[0] || websiteUrl;
  }
}

function designerWebsiteLabel(websiteUrl: string, pageTitle: string | null, designerName: string | null): string {
  const title = pageTitle?.trim();
  if (title && title.length <= 72) return title;
  return designerName?.trim() || inferredDesignerName(websiteUrl);
}

function ProjectDetailPage({ projectId }: { projectId: string }) {
  return <NoteEditingProvider><ProjectDetailView projectId={projectId}/></NoteEditingProvider>;
}

function ProjectDetailView({ projectId }: { projectId: string }) {
  const currency = useCrafts().data?.currency ?? 'USD';
  const query = useGetProject(projectId, { query: { queryKey: getGetProjectQueryKey(projectId) } });
  const [editing, setEditing] = useState(false);
  const previewTitle = usePreviewDesignerWebsiteTitle();
  const [designerMode, setDesignerMode] = useState<DesignerMode>('name');
  const [designerPreviewMessage, setDesignerPreviewMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const noteEditing = useNoteEditing();
  const showProgress = noteEditing.openId === NEW_NOTE;
  const [progressPhoto, setProgressPhoto] = useState<File | null>(null);
  const [progressPhotoPreview, setProgressPhotoPreview] = useState('');
  const [progressPhotoError, setProgressPhotoError] = useState('');
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const update = useUpdateProject();
  const remove = useDeleteProject();
  const removeProgressPhoto = useDeleteProgressPhoto();
  const [photoRemovalError, setPhotoRemovalError] = useState('');
  const [removingPhotoEntryId, setRemovingPhotoEntryId] = useState('');
  const project = query.data;
  const [finishUp, closeFinishUp] = useFinishUp(project?.status);
  useEffect(() => {
    if (!progressPhoto) {
      setProgressPhotoPreview('');
      return;
    }
    const preview = URL.createObjectURL(progressPhoto);
    setProgressPhotoPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [progressPhoto]);
  const [editProgressSettings, setEditProgressSettings] = useState<ProgressSettingsDraft>(defaultProgressSettings);
  const [showEditProgressError, setShowEditProgressError] = useState(false);
  const [editYarns, setEditYarns] = useState<YarnDraft[]>([]);
  const [editYarnsError, setEditYarnsError] = useState('');
  const [progressAmount, setProgressAmount] = useState<ProgressAmountDraft>({ percent: '0', value: '', done: [] });
  const [progressAmountError, setProgressAmountError] = useState('');
  const editForm = useForm<ProjectFormValues>({
    defaultValues: { title: '', craft: 'knitting', status: 'planning', description: '', patternName: '', patternDesigner: '', designerWebsite: '', designerPageTitle: '', tools: '', hookSize: '', hasSecondHook: false, secondHookSize: '', ...emptyNeedleValues, startedAt: '', startedAtPrecision: 'day', targetDate: '', targetDatePrecision: 'day', completedAt: '', completedAtPrecision: 'day' },
  });
  useEffect(() => {
    if (!project) return;
    editForm.reset({
      title: project.title, craft: project.craft, status: project.status,
      description: project.description || '', patternName: project.patternName || '',
      patternDesigner: project.patternDesigner || '',
      designerWebsite: project.designerWebsite || '', designerPageTitle: project.designerPageTitle || '',
      tools: project.tools || '', hookSize: project.hookSize || '',
      hasSecondHook: Boolean(project.secondHookSize), secondHookSize: project.secondHookSize || '',
      ...needleValuesFromProject(project),
      startedAt: dateForProjectForm(project.startedAt, project.startedAtPrecision),
      startedAtPrecision: project.startedAtPrecision,
      targetDate: dateForProjectForm(project.targetDate, project.targetDatePrecision),
      targetDatePrecision: project.targetDatePrecision,
      completedAt: dateForProjectForm(project.completedAt, project.completedAtPrecision),
      completedAtPrecision: project.completedAtPrecision,
    });
    setDesignerMode(project.designerWebsite ? 'website' : 'name');
    setDesignerPreviewMessage('');
    setEditProgressSettings(progressSettingsFromProject(project));
    setShowEditProgressError(false);
    setEditYarns(yarnDraftsFromProject(project.yarns));
    setEditYarnsError('');
  }, [editing, project?.id, project?.completedAt, project?.progressMethod, editForm.reset]);
  const previewEditDesignerTitle = () => {
    const websiteUrl = editForm.getValues('designerWebsite').trim();
    if (!websiteUrl) {
      setDesignerPreviewMessage('Enter a website link first.');
      return;
    }
    setDesignerPreviewMessage('');
    previewTitle.mutate({ data: { websiteUrl } }, {
      onSuccess: (result) => {
        if (editForm.getValues('designerWebsite').trim() !== websiteUrl) return;
        editForm.setValue('designerWebsite', result.websiteUrl, { shouldDirty: true });
        editForm.setValue('designerPageTitle', result.pageTitle || '', { shouldDirty: true });
        editForm.setValue('patternDesigner', result.designerName, { shouldDirty: true });
        if (!result.pageTitle) setDesignerPreviewMessage('No page title was found. You can still save the link.');
      },
      onError: () => setDesignerPreviewMessage('We could not preview that website. Check the link and try again.'),
    });
  };
  const progressForm = useForm<{ notes: string }>({ defaultValues: { notes: '' } });
  const latestProgressValue = project?.progress.reduce<{ createdAt: string; progressValue: number | null } | undefined>(
    (latest, entry) => (!latest || entry.createdAt > latest.createdAt ? entry : latest), undefined,
  )?.progressValue;
  const invalidate = () => {
    void client.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    void client.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
    void client.invalidateQueries({ queryKey: getGetProjectsQueryKey() });
    void client.invalidateQueries({ queryKey: getGetStashYarnsQueryKey() });
    void client.invalidateQueries({ queryKey: getGetSkeinSuggestionsQueryKey() });
  };
  const saveEdit = editForm.handleSubmit((values) => {
    if (progressSettingsError(editProgressSettings)) {
      setShowEditProgressError(true);
      return;
    }
    const yarnList = yarnsForApi(editYarns);
    setEditYarnsError(typeof yarnList === 'string' ? yarnList : '');
    if (typeof yarnList === 'string') return;
    const payload: UpdateProject = {
      title: values.title.trim(), craft: values.craft, status: values.status,
      description: values.description || null, patternName: values.patternName || null,
      patternDesigner: values.patternDesigner.trim() || null,
      designerWebsite: designerMode === 'website' ? values.designerWebsite.trim() || null : null,
      designerPageTitle: designerMode === 'website' ? values.designerPageTitle.trim() || null : null,
      yarns: yarnList,
      tools: values.tools || null,
      ...hooksForApi(values),
      ...needlesForApi(values),
      startedAt: dateForProjectApi(values.startedAt, values.startedAtPrecision),
      startedAtPrecision: values.startedAtPrecision,
      targetDate: dateForProjectApi(values.targetDate, values.targetDatePrecision),
      targetDatePrecision: values.targetDatePrecision,
      // With no date chosen, the server fills in today when the project is
      // marked finished and clears the date when it's reopened.
      ...(values.status === 'completed' && values.completedAt
        ? {
            completedAt: dateForProjectApi(values.completedAt, values.completedAtPrecision),
            completedAtPrecision: values.completedAtPrecision,
          }
        : {}),
      ...progressSettingsForApi(editProgressSettings),
    };
    update.mutate({ projectId, data: payload }, { onSuccess: () => { invalidate(); setEditing(false); } });
  });
  const addProgress = useAddProgress();
  // Saves the new note and says whether it went through.
  const persistProgress = async (): Promise<boolean> => {
    if (!project || !(await progressForm.trigger())) return false;
    const amount = progressAmountForApi(project, progressAmount);
    if (typeof amount === 'string') {
      setProgressAmountError(amount);
      return false;
    }
    setProgressAmountError('');
    const payload: CreateProgress = { notes: progressForm.getValues('notes').trim(), ...amount };
    setProgressPhotoError('');
    if (progressPhoto) {
      const uploaded = await uploadProgressPhoto(projectId, progressPhoto);
      if ('error' in uploaded) {
        setProgressPhotoError(uploaded.error);
        return false;
      }
      payload.photoPath = uploaded.photoPath;
    }
    try {
      await addProgress.mutateAsync({ projectId, data: payload });
    } catch {
      return false;
    }
    trackSuccessfulAction('progress_updated', () => {
      invalidate();
      setProgressPhoto(null);
      progressForm.reset({ notes: '' });
    })();
    return true;
  };
  useNoteEditor(NEW_NOTE, { dirty: () => Boolean(progressForm.getValues('notes').trim() || progressPhoto), save: persistProgress });
  const submitProgress = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await persistProgress()) noteEditing.close();
  };
  const startNote = () => {
    void noteEditing.open(NEW_NOTE).then((opened) => {
      if (!opened) return;
      setProgressAmount(amountDraftFor(project!, latestProgressValue));
      setProgressAmountError('');
    });
  };
  const deleteProject = () => remove.mutate({ projectId }, {
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: getGetProjectsQueryKey() });
      void client.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      setLocation('/projects');
    },
  });
  const deleteEntryPhoto = (entryId: string) => {
    setPhotoRemovalError('');
    setRemovingPhotoEntryId(entryId);
    removeProgressPhoto.mutate({ projectId, entryId }, {
      onSuccess: invalidate,
      onError: () => setPhotoRemovalError('We couldn’t remove that photo. Please try again.'),
      onSettled: () => setRemovingPhotoEntryId(''),
    });
  };
  const saveTotals = (data: ProjectTotals) => setProjectTotals(projectId, data).then((saved) => {
    client.setQueryData<ProjectDetail>(getGetProjectQueryKey(projectId), (old) => (old ? { ...old, totalSpendCents: saved.totalSpendCents ?? null, hoursSpent: saved.hoursSpent ?? null } : old));
  });
  if (query.isLoading) return <PortalLayout active="projects"><LoadingScreen label="Finding this project…"/></PortalLayout>;
  if (query.isError || !project) return <PortalLayout active="projects"><QueryProblem retry={() => query.refetch()} message="We couldn't find this project."/></PortalLayout>;
  const craftLabel = project.craft === 'knitting' ? 'Knitting' : 'Crochet';
  return <PortalLayout active="projects">
    <Link href="/projects" className="back-link" data-testid="link-back-projects"><ArrowLeft size={16}/> Back to projects</Link>
     <div className="detail-heading"><div className="detail-heading-copy"><div><h1 className="serif">{project.title}</h1><div className="detail-status"><StatusPill status={project.status}/><span>{craftLabel}</span>{project.startedAt && <span>Started {formatProjectDate(project.startedAt, project.startedAtPrecision)}</span>}</div></div><div className="detail-actions"><StarButton project={project} className="detail-star"/><button className="text-action" onClick={() => setEditing(!editing)} data-testid="button-edit-project">{editing ? 'Close edit' : 'Edit details'}</button><button className="text-action text-action-danger" aria-label="Delete project" onClick={() => setConfirmDelete(true)} data-testid="button-delete-project">Delete</button></div></div><PinnedSwatch tilt={2} pin={2} className="detail-pinned"><YarnCardArt project={project} pinned/></PinnedSwatch></div>
    {finishUp && <FinishUpPrompt hours={project.hoursSpent} cents={project.totalSpendCents} currency={currency} onSaveHours={(hours) => saveTotals({ hoursSpent: hours })} onSaveSpend={(cents) => saveTotals({ totalSpendCents: cents })} onDone={closeFinishUp}/>}
    <SkeinSuggestions projectId={project.id}/>
    {confirmDelete && <div className="confirm-banner"><div><b>Delete this project?</b><span>This will permanently remove the project and its progress notes.</span></div><button className="button button-quiet" onClick={() => setConfirmDelete(false)} data-testid="button-cancel-delete">Cancel</button><button className="button button-danger" onClick={deleteProject} disabled={remove.isPending} data-testid="button-confirm-delete">{remove.isPending ? 'Removing…' : 'Delete project'}</button></div>}
    {editing && <Form {...editForm}><form className="edit-form loom-card" onSubmit={saveEdit} noValidate><div className="form-intro"><h2 className="serif">Edit details</h2></div><div className="form-grid">
      <div className="field-block field-wide"><label htmlFor="edit-title">Project name <b>*</b></label><input id="edit-title" maxLength={160} aria-invalid={editForm.formState.errors.title ? true : undefined} {...editForm.register('title', { validate: (value) => value.trim() !== '' || 'Your project needs a name.' })} data-testid="input-edit-title"/>{editForm.formState.errors.title && <span className="field-error" role="alert" data-testid="error-edit-title">{editForm.formState.errors.title.message}</span>}</div>
      <div className="field-block"><label htmlFor="edit-craft">Craft</label><select id="edit-craft" {...editForm.register('craft')} data-testid="select-edit-craft"><option value="knitting">Knitting</option><option value="crochet">Crochet</option></select></div>
      <div className="field-block"><label htmlFor="edit-status">Status</label><select id="edit-status" {...editForm.register('status')} data-testid="select-edit-status"><option value="planning">Planning</option><option value="in_progress">In progress</option><option value="paused">On pause</option><option value="completed">Finished</option></select></div>
      <ProgressMethodFields value={editProgressSettings} onChange={setEditProgressSettings} prefix="edit" error={showEditProgressError ? progressSettingsError(editProgressSettings) : ''}/>
      <div className="field-block"><label htmlFor="edit-pattern">Pattern name</label><input id="edit-pattern" {...editForm.register('patternName')} data-testid="input-edit-pattern"/></div>
       <DesignerEntry form={editForm} mode={designerMode} onModeChange={(mode) => { setDesignerMode(mode); setDesignerPreviewMessage(''); }} onPreview={previewEditDesignerTitle} onClearPreview={() => setDesignerPreviewMessage('')} isPreviewing={previewTitle.isPending} message={designerPreviewMessage} prefix="edit"/>
      <ProjectYarnsField value={editYarns} onChange={(value) => { setEditYarns(value); setEditYarnsError(''); }} idPrefix="edit" error={editYarnsError}/>
      {project.yarn && <p className="legacy-yarn-note field-wide"><b>Saved yarn note:</b> {project.yarn} <span>This earlier entry is being kept unchanged.</span></p>}
      {editForm.watch('craft') === 'crochet' ? (
        <HookFields form={editForm} idPrefix="edit">{project.tools && <p className="legacy-yarn-note"><b>Saved tools note:</b> {project.tools}<span>This earlier note is being kept unchanged.</span></p>}</HookFields>
      ) : (
        <>
          <NeedleFields form={editForm} idPrefix="edit"/>
          {project.tools && <p className="legacy-yarn-note field-wide"><b>Saved tools note:</b> {project.tools}<span>This earlier note is being kept unchanged.</span></p>}
        </>
      )}
       <ProjectDateField id="edit-started" label="Started on" value={editForm.watch('startedAt')} precision={editForm.watch('startedAtPrecision')} onValueChange={(value) => editForm.setValue('startedAt', value)} onPrecisionChange={(precision) => editForm.setValue('startedAtPrecision', precision)} testId="input-edit-start-date"/>
       <ProjectDateField id="edit-target" label="Target date" value={editForm.watch('targetDate')} precision={editForm.watch('targetDatePrecision')} onValueChange={(value) => editForm.setValue('targetDate', value)} onPrecisionChange={(precision) => editForm.setValue('targetDatePrecision', precision)} testId="input-edit-target-date"/>
       {editForm.watch('status') === 'completed' && <ProjectDateField id="edit-completed" label="Finished on" value={editForm.watch('completedAt')} precision={editForm.watch('completedAtPrecision')} onValueChange={(value) => editForm.setValue('completedAt', value)} onPrecisionChange={(precision) => editForm.setValue('completedAtPrecision', precision)} testId="input-edit-completed-date"/>}
      <div className="field-block field-wide"><label htmlFor="edit-description">Notes</label><textarea id="edit-description" rows={3} {...editForm.register('description')} data-testid="input-edit-description"/></div>
    </div>{update.isError && <p className="mutation-error">We couldn't save those changes. Try again.</p>}<div className="form-actions"><button type="button" className="button button-quiet" onClick={() => setEditing(false)} data-testid="button-cancel-edit">Cancel</button><button className="button button-primary" type="submit" disabled={update.isPending} data-testid="button-update-project">{update.isPending ? 'Saving…' : 'Save changes'} <Check size={15}/></button></div></form></Form>}
    <section className="detail-main-grid">
      <div className="detail-primary">
        <article className="progress-hero loom-card"><div className="progress-hero-copy"><h2 className="serif">Progress</h2>{progressDetail(project, latestProgressValue) && <p className="progress-detail" data-testid="text-progress-detail">{progressDetail(project, latestProgressValue)}</p>}<p>{progressSummary(project.progress)}</p></div><div className="progress-ring" style={{ '--progress': `${project.completionPercent * 3.6}deg` } as CSSProperties}><div><strong>{project.completionPercent}<small>%</small></strong><span>complete</span></div></div></article>
        <ProjectCounter key={project.id} projectId={project.id} initial={project.counter} bar={{ label: project.title, actions: <button type="button" className="button button-primary button-small" onClick={() => { startNote(); requestAnimationFrame(() => document.getElementById('progress-notes')?.focus()); }} data-testid="button-bar-add-note">Add a note</button> }}/>
        <div className="progress-log-heading"><div><h2 className="serif">Progress journal</h2></div><button className="button button-primary button-small" onClick={() => { if (showProgress) noteEditing.close(); else startNote(); }} data-testid="button-add-progress">{showProgress ? <X size={15}/> : <Plus size={15}/>} {showProgress ? 'Close note' : 'Add a note'}</button></div>
        {showProgress && <Form {...progressForm}><form className="progress-form loom-card" onSubmit={submitProgress} noValidate><div className="field-block"><label htmlFor="progress-notes">What did you work on?</label><textarea id="progress-notes" rows={3} placeholder="A few rows, a tricky bit figured out, a lovely color change…" {...progressForm.register('notes', { required: 'Add a note about this session.', maxLength: { value: 2000, message: 'Keep your note under 2,000 characters.' } })} data-testid="input-progress-notes"/>{progressForm.formState.errors.notes && <span className="field-error">{progressForm.formState.errors.notes.message}</span>}</div><div className="field-block progress-photo-field"><label htmlFor="progress-photo">Add a progress photo (optional)</label><input id="progress-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setProgressPhoto(event.target.files?.[0] ?? null); setProgressPhotoError(''); }} data-testid="input-progress-photo"/>{progressPhotoPreview && <div className="progress-photo-preview"><img src={progressPhotoPreview} alt="Selected progress photo preview"/><button type="button" className="button button-quiet" onClick={() => setProgressPhoto(null)}>Remove photo</button></div>}</div><div className="progress-form-row"><ProgressAmountField project={project} value={progressAmount} onChange={setProgressAmount}/>{progressAmountError && <span className="field-error" role="alert">{progressAmountError}</span>}</div>{(addProgress.isError || progressPhotoError) && <p className="mutation-error">{progressPhotoError || "Your note didn't stick this time. Please try again."}</p>}<div className="form-actions"><button type="button" className="button button-quiet" onClick={() => { noteEditing.close(); setProgressPhoto(null); }} data-testid="button-cancel-progress">Cancel</button><button type="submit" className="button button-primary" disabled={addProgress.isPending} data-testid="button-save-progress">{addProgress.isPending ? 'Saving note…' : 'Save progress'} <ArrowRight size={15}/></button></div></form></Form>}
        {photoRemovalError && <p className="mutation-error" role="alert">{photoRemovalError}</p>}
        {project.progress.length ? <div className="timeline">{[...project.progress].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((entry, position) => <ProgressEntryCard key={entry.id} project={project} entry={entry} isLatest={position === 0} onChanged={invalidate}>{entry.photoPath && <><img className="timeline-photo" src={`/api/projects/${projectId}/progress/${entry.id}/photo`} alt={`Progress photo for ${project.title}`} loading="lazy"/><button type="button" className="button button-quiet button-remove-progress-photo" onClick={() => deleteEntryPhoto(entry.id)} disabled={removingPhotoEntryId === entry.id} data-testid={`button-remove-progress-photo-${entry.id}`}>{removingPhotoEntryId === entry.id ? 'Removing photo…' : 'Remove photo'} <X size={14}/></button></>}</ProgressEntryCard>)}</div> : <div className="journal-empty"><h3>No notes yet</h3><p>Add a note each time you work on this project.</p><button className="button button-outline" onClick={startNote} data-testid="button-first-progress">Add your first note <ArrowRight size={15}/></button></div>}
      </div>
      <aside className="detail-aside">
        <div className="aside-card loom-card"><h3 className="serif">Details</h3><dl className="detail-list">
          <div><dt>Pattern</dt><dd>{project.patternName || 'Not added yet'}</dd></div>
          <div><dt>Designer</dt><dd>{project.designerWebsite ? <a href={project.designerWebsite} target="_blank" rel="noopener noreferrer" data-testid="link-designer-website">{designerWebsiteLabel(project.designerWebsite, project.designerPageTitle, project.patternDesigner)}</a> : project.patternDesigner || 'Not added yet'}</dd></div>
          <div><dt>{project.yarns.length > 1 ? 'Yarns' : 'Yarn'}</dt><dd><ProjectYarnList project={project}/></dd></div>
          {project.yarn && project.yarns.length > 0 && <div><dt>Previous yarn note</dt><dd>{project.yarn}</dd></div>}
          {project.craft === 'crochet'
            ? <div><dt>Hook size</dt><dd>{project.hookSize || 'Not added yet'}</dd></div>
            : <div><dt>Needle</dt><dd data-testid="text-needle">{describeNeedle(project.needleSize, project.needleType, project.needleCableLength) || 'Not added yet'}</dd></div>}
          {project.craft === 'crochet' && project.secondHookSize && <div><dt>Second hook</dt><dd data-testid="text-second-hook">{project.secondHookSize}</dd></div>}
          {project.craft === 'knitting' && describeNeedle(project.secondNeedleSize, project.secondNeedleType, project.secondNeedleCableLength) && <div><dt>Second needle</dt><dd data-testid="text-second-needle">{describeNeedle(project.secondNeedleSize, project.secondNeedleType, project.secondNeedleCableLength)}</dd></div>}
          {project.tools && <div><dt>Saved tools note</dt><dd>{project.tools}</dd></div>}
          <div><dt>Target date</dt><dd>{formatProjectDate(project.targetDate, project.targetDatePrecision) || 'No date in mind'}</dd></div>
          {project.completedAt && <div><dt>Finished on</dt><dd data-testid="text-completed-date">{formatProjectDate(project.completedAt, project.completedAtPrecision)}</dd></div>}
          {project.status === 'completed' && <HoursRow hours={project.hoursSpent} onSave={(hours) => saveTotals({ hoursSpent: hours })}/>}
          <SpendRow cents={project.totalSpendCents} currency={currency} onSave={(cents) => saveTotals({ totalSpendCents: cents })}/>
        </dl>{project.description && <div className="personal-note"><span>Notes</span><p>{project.description}</p></div>}<button className="aside-edit" onClick={() => setEditing(!editing)} data-testid="button-edit-details"><Feather size={14}/> Edit details</button></div>
      </aside>
    </section>
  </PortalLayout>;
}

function stashPhotoUrl(yarn: Pick<StashYarn, 'id' | 'updatedAt'>): string {
  return `/api/yarn-stash/${yarn.id}/photo?v=${encodeURIComponent(String(yarn.updatedAt))}`;
}

function yarnName(yarn: Pick<StashYarn, 'brand' | 'subBrand'>): string {
  return [yarn.brand, yarn.subBrand].filter(Boolean).join(' ');
}

function skeinsLabel(yarn: Pick<StashYarn, 'skeinsPurchased' | 'skeinsLeft'>): string {
  if (yarn.skeinsPurchased === null) return '';
  const left = yarn.skeinsLeft ?? yarn.skeinsPurchased;
  return `${left} of ${yarn.skeinsPurchased} ${yarn.skeinsPurchased === 1 ? 'skein' : 'skeins'} left`;
}

function StashYarnCard({ yarn }: { yarn: StashYarn }) {
  return <Link href={`/stash/${yarn.id}`} className="stash-card loom-card lift" data-testid={`card-stash-yarn-${yarn.id}`}>
    <span className={`stash-photo${yarn.photoPath ? '' : ' needs-photo'}`}>{yarn.photoPath ? <img src={stashPhotoUrl(yarn)} alt={`${yarnName(yarn)}${yarn.color ? ` in ${yarn.color}` : ''}`} loading="lazy"/> : <span className="needs-photo-mark"><Camera size={20}/>Needs a photo</span>}<ColorDot color={yarn.generalColor} className="stash-photo-dot"/></span>
    <span className="stash-card-body">
      <h3>{yarnName(yarn)}</h3>
      {yarn.color && <p>{yarn.color}</p>}
      <span className="stash-card-meta">{[weightLabel(yarn.weight), yarn.blend.map((part) => `${part.percent}% ${part.fiber}`).join(', ')].filter(Boolean).join(' · ')}</span>
      {skeinsLabel(yarn) && <span className="stash-card-skeins">{skeinsLabel(yarn)}</span>}
    </span>
  </Link>;
}

function StashPage() {
  const [search, setSearch] = useState('');
  const [weight, setWeight] = useState('');
  const [color, setColor] = useState('');
  const [sort, setSort] = useSavedSort('mwedi:stash-sort', stashSorts);
  const [archived, setArchived] = useState(false);
  const params = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(weight ? { weight: weight as YarnWeight } : {}),
    ...(color ? { generalColor: color as GeneralColor } : {}),
    ...(archived ? { archived: true } : {}),
  };
  const clearFilters = () => { setSearch(''); setWeight(''); setColor(''); setArchived(false); };
  const query = useGetStashYarns(params, { query: { queryKey: getGetStashYarnsQueryKey(params) } });
  const filtered = Boolean(search || weight || color);
  return <PortalLayout active="stash">
    <PageHeading title="Yarn stash" action={<Link href="/stash/new" className="button button-primary" data-testid="link-add-yarn"><Plus size={17}/> Add yarn</Link>}/>
    <SkeinSuggestions/>
    <div className="catalog-tools">
      <label className="search-box"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by brand, color or fiber…" aria-label="Search your stash" data-testid="input-search-stash"/>{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/></button>}</label>
      <label className="select-wrap"><Filter size={15}/><select aria-label="Filter by weight" value={weight} onChange={(event) => setWeight(event.target.value)} data-testid="select-weight-filter"><option value="">Every weight</option>{yarnWeights.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
      <label className="select-wrap">{color ? <ColorDot color={color as GeneralColor}/> : <Palette size={15}/>}<select aria-label="Filter by color" value={color} onChange={(event) => setColor(event.target.value)} data-testid="select-color-filter"><option value="">Every color</option>{generalColors.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
      <label className="select-wrap"><ArrowUpDown size={15}/><select aria-label="Sort your stash" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} data-testid="select-stash-sort">{stashSorts.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
      <button type="button" className={`starred-filter${archived ? ' is-active' : ''}`} aria-pressed={archived} onClick={() => setArchived(!archived)} data-testid="button-archive-filter"><Archive size={14}/> Archive</button>
      {(filtered || archived) && <button className="clear-filters" onClick={clearFilters} data-testid="button-clear-stash-filters">Clear filters</button>}
    </div>
    <div className="catalog-result-caption">{query.data ? <><b>{query.data.length}</b> {archived ? 'in your Archive' : query.data.length === 1 ? 'yarn' : 'yarns'}</> : null}</div>
    {query.isLoading ? <div className="stash-grid">{[0, 1, 2, 3].map((item) => <div className="card-skeleton" key={item}/>)}</div>
      : query.isError ? <QueryProblem retry={() => query.refetch()}/>
      : query.data?.length ? <div className="stash-grid">{sortStash(query.data, sort).map((yarn) => <StashYarnCard key={yarn.id} yarn={yarn}/>)}</div>
      : archived && !filtered ? <div className="no-results"><Archive size={23}/><h3>Nothing in your Archive</h3><p>Yarn you’ve used up can be moved here.</p></div>
      : filtered ? <div className="no-results"><Search size={23}/><h3>No yarn matches</h3><p>Try a different search or clear a filter.</p><button className="button button-outline" onClick={clearFilters}>Reset filters</button></div>
      : <div className="empty-projects"><h3>No yarn yet</h3><p>Add your first yarn to start your stash.</p><Link href="/stash/new" className="button button-primary" data-testid="link-add-first-yarn"><Plus size={16}/> Add yarn</Link></div>}
  </PortalLayout>;
}

type StashDraft = {
  brand: string; subBrand: string; color: string; generalColor: GeneralColor | null; weight: YarnWeight | null;
  blend: BlendDraft; brandLink: string; skeinsPurchased: string; skeinsLeft: string;
};

const emptyStashDraft: StashDraft = { brand: '', subBrand: '', color: '', generalColor: null, weight: null, blend: [], brandLink: '', skeinsPurchased: '', skeinsLeft: '' };

function draftFromYarn(yarn: StashYarn): StashDraft {
  return {
    brand: yarn.brand, subBrand: yarn.subBrand ?? '', color: yarn.color ?? '', generalColor: yarn.generalColor, weight: yarn.weight,
    blend: yarn.blend.map((part) => ({ fiber: part.fiber, percent: String(part.percent) })), brandLink: yarn.brandLink ?? '',
    skeinsPurchased: yarn.skeinsPurchased === null ? '' : String(yarn.skeinsPurchased),
    skeinsLeft: yarn.skeinsLeft === null ? '' : String(yarn.skeinsLeft),
  };
}

function skeinsForApi(value: string): number | null | 'invalid' {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 999 && Number.isInteger(number * 2) ? number : 'invalid';
}

function StashYarnFormPage({ yarnId }: { yarnId?: string }) {
  const existing = useGetStashYarn(yarnId ?? '', { query: { enabled: Boolean(yarnId), queryKey: getGetStashYarnQueryKey(yarnId ?? '') } });
  if (yarnId && existing.isLoading) return <PortalLayout active="stash"><LoadingScreen label="Finding this yarn…"/></PortalLayout>;
  if (yarnId && (existing.isError || !existing.data)) return <PortalLayout active="stash"><QueryProblem retry={() => existing.refetch()} message="We couldn’t find this yarn."/></PortalLayout>;
  return <StashYarnForm yarn={existing.data} key={existing.data?.id ?? 'new'}/>;
}

function stashHasMoreDetails(draft: StashDraft) {
  return Boolean(draft.subBrand.trim() || draft.brandLink.trim() || draft.skeinsPurchased.trim() || draft.skeinsLeft.trim() || draft.blend.some((part) => part.fiber || part.percent));
}

function StashYarnForm({ yarn }: { yarn?: StashYarn }) {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const create = useCreateStashYarn();
  const update = useUpdateStashYarn();
  const remove = useDeleteStashYarn();
  const [draft, setDraft] = useState<StashDraft>(() => yarn ? draftFromYarn(yarn) : emptyStashDraft);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'brand' | 'photo' | 'blend' | 'link' | 'skeins' | 'save', string>>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reviewing, setReviewing] = useState<CatalogField | null>(null);
  // Sub brand, link, blend and skeins sit behind "More details" so a new
  // yarn only asks for a photo, brand and color up front.
  const [moreOpen, setMoreOpen] = useState(() => stashHasMoreDetails(draft));
  const showMore = moreOpen || Boolean(errors.link || errors.blend || errors.skeins);
  const reviews = useGetStashYarnReviews(yarn?.id ?? '', { query: { enabled: Boolean(yarn), queryKey: getGetStashYarnReviewsQueryKey(yarn?.id ?? '') } });
  const errorFor: Partial<Record<keyof StashDraft, keyof typeof errors>> = { brand: 'brand', blend: 'blend', brandLink: 'link', skeinsPurchased: 'skeins', skeinsLeft: 'skeins' };
  const set = (change: Partial<StashDraft>) => {
    setDraft((current) => ({ ...current, ...change }));
    const cleared = Object.keys(change).map((key) => errorFor[key as keyof StashDraft]).filter(Boolean);
    if (cleared.length) setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !cleared.includes(key as keyof typeof errors))));
  };

  useEffect(() => {
    if (!photo) { setPhotoPreview(''); return; }
    const preview = URL.createObjectURL(photo);
    setPhotoPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [photo]);

  const catalogParams = {
    brand: useSettledValue(draft.brand.trim()),
    subBrand: useSettledValue(draft.subBrand.trim()),
    color: useSettledValue(draft.color.trim()),
  };
  const catalog = useGetYarnCatalog(catalogParams, { query: { queryKey: getGetYarnCatalogQueryKey(catalogParams), placeholderData: (previous) => previous } });
  const fibers = catalog.data?.fibers ?? [];

  // Picking a sub brand or color the catalog already knows fills in what the
  // first maker saved, without overwriting anything typed here.
  useEffect(() => {
    const line = catalog.data?.subBrands.find((item) => item.name === draft.subBrand);
    if (!line) return;
    setDraft((current) => ({
      ...current,
      blend: current.blend.length ? current.blend : line.blend.map((part) => ({ fiber: part.fiber, percent: String(part.percent) })),
      brandLink: current.brandLink || line.link || '',
    }));
  }, [catalog.data?.subBrands, draft.subBrand]);
  useEffect(() => {
    const color = catalog.data?.colors.find((item) => item.name === draft.color);
    if (color?.generalColor) setDraft((current) => current.generalColor ? current : { ...current, generalColor: color.generalColor });
  }, [catalog.data?.colors, draft.color]);

  // Skeins left follows a change to skeins purchased until the maker types
  // their own number, with a gentle note saying what changed.
  const [leftTouched, setLeftTouched] = useState(false);
  const [leftNudge, setLeftNudge] = useState<{ from: number; to: number } | null>(null);
  const changePurchased = (value: string) => {
    const change: Partial<StashDraft> = { skeinsPurchased: value };
    if (yarn && !leftTouched) {
      const purchased = skeinsForApi(value);
      const after = typeof purchased === 'number' ? skeinsLeftAfter(yarn.skeinsPurchased, yarn.skeinsLeft, purchased) : null;
      change.skeinsLeft = after === null ? (yarn.skeinsLeft === null ? '' : String(yarn.skeinsLeft)) : String(after);
      setLeftNudge(after === null || yarn.skeinsLeft === null ? null : { from: yarn.skeinsLeft, to: after });
    }
    set(change);
  };
  const [offer, setOffer] = useState<RenameOffer | null>(null);
  const [renaming, setRenaming] = useState(false);
  // A changed yarn name shows on its projects and the Overview too.
  const refreshLinked = () => refreshPaths(client, '/api/projects', '/api/dashboard', '/api/yarn-catalog');
  const done = async (saved?: StashYarn) => {
    // Archived yarn isn't added to the stash list, only updated where it's shown.
    if (saved) showSaved(client, { list: getGetStashYarnsQueryKey(), item: getGetStashYarnQueryKey(saved.id) }, saved, { insert: !saved.archivedAt });
    else if (yarn) showRemoved(client, getGetStashYarnsQueryKey(), yarn.id);
    if (saved?.restored) showSignpost(`Welcome back: ${[saved.brand, saved.subBrand, saved.color].filter(Boolean).join(' ')} was in your Archive, so it’s back in your stash with your new details.`);
    refreshLinked();
    const rename = yarn && saved && (yarn.brand !== saved.brand || yarn.subBrand !== saved.subBrand)
      ? await getStashYarns().then((stash) => findRenameOffer(yarn, saved, stash)).catch(() => null)
      : null;
    // Offer the Archive when this edit used the last of the yarn.
    const finished = yarn && saved && !saved.archivedAt && usedUp(saved) && !usedUp(yarn) ? saved : null;
    if (rename || finished) { setOffer(rename); setArchiveOffer(finished); return; }
    setLocation('/stash');
  };
  const [archiveOffer, setArchiveOffer] = useState<StashYarn | null>(null);
  const answerArchive = () => {
    setArchiveOffer(null);
    if (!offer) setLocation('/stash');
  };
  const answerOffer = async (rename: boolean) => {
    if (rename && offer) {
      setRenaming(true);
      try { await acceptRenameOffer(offer); } catch { setRenaming(false); setErrors({ save: 'We couldn’t rename the other yarns just now. Please try again.' }); return; }
      void client.invalidateQueries({ queryKey: getGetStashYarnsQueryKey() });
      refreshPaths(client, '/api/yarn-stash/');
      refreshLinked();
    }
    setOffer(null);
    if (!archiveOffer) setLocation('/stash');
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (!draft.brand.trim()) nextErrors.brand = 'Enter the yarn’s brand.';
    if (!photo && !yarn?.photoPath) nextErrors.photo = 'Add a photo of this yarn.';
    if (photo && photo.size > 10 * 1024 * 1024) nextErrors.photo = 'Choose a photo smaller than 10 MB.';
    if (photo && !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) nextErrors.photo = 'Choose a JPEG, PNG, or WebP photo.';
    const blend = blendForApi(draft.blend);
    if (typeof blend === 'string') nextErrors.blend = blend;
    const brandLink = draft.brandLink.trim();
    if (brandLink && !isHttpWebsiteUrl(brandLink)) nextErrors.link = 'Enter a link starting with http:// or https://.';
    const skeinsPurchased = skeinsForApi(draft.skeinsPurchased);
    const skeinsLeft = skeinsForApi(draft.skeinsLeft);
    if (skeinsPurchased === 'invalid' || skeinsLeft === 'invalid') nextErrors.skeins = 'Enter skeins in whole or half skeins, like 3 or 2.5.';
    else if (skeinsLeft !== null && skeinsPurchased !== null && skeinsLeft > skeinsPurchased) nextErrors.skeins = 'Skeins left can’t be more than skeins purchased.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || typeof blend === 'string' || skeinsPurchased === 'invalid' || skeinsLeft === 'invalid') return;

    setSaving(true);
    try {
      let photoPath = yarn?.photoPath;
      if (photo) {
        const contentType = photo.type as 'image/jpeg' | 'image/png' | 'image/webp';
        const upload = await requestStashPhotoUpload({ name: photo.name || 'yarn-photo', size: photo.size, contentType });
        const uploaded = await fetch(upload.uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: photo });
        if (!uploaded.ok) throw new Error('The photo upload did not finish.');
        photoPath = upload.photoPath;
      }
      const data = {
        brand: draft.brand.trim(), subBrand: draft.subBrand.trim() || null, color: draft.color.trim() || null,
        generalColor: draft.generalColor, weight: draft.weight, blend, brandLink: brandLink || null,
        photoPath: photoPath!, skeinsPurchased, skeinsLeft,
      };
      const options = {
        onSuccess: (saved: StashYarn) => void done(saved),
        onError: (error: unknown) => setErrors({ save: (error as { data?: { error?: string } })?.data?.error ?? 'We couldn’t save this yarn just now. Please try again.' }),
        onSettled: () => setSaving(false),
      };
      if (yarn) update.mutate({ yarnId: yarn.id, data }, options);
      else create.mutate({ data }, options);
    } catch {
      setErrors({ photo: 'We couldn’t upload that photo. Please try again.' });
      setSaving(false);
    }
  };

  const deleteYarn = () => yarn && remove.mutate({ yarnId: yarn.id }, { onSuccess: () => void done() });
  const photoShown = photoPreview || (yarn?.photoPath ? stashPhotoUrl(yarn) : '');
  // Only names the catalog saved can be reviewed, so the button appears once
  // a yarn is in the stash.
  const reviewButton = (field: CatalogField) => yarn && (field === 'brand' || (field === 'sub_brand' ? yarn.subBrand : yarn.color))
    ? <NameReviewButton field={field} open={reviewing === field} onToggle={() => setReviewing(reviewing === field ? null : field)}/>
    : null;
  const reviewForm = (field: CatalogField, currentName: string | null) => yarn && reviewing === field && currentName
    ? <NameReviewForm yarnId={yarn.id} field={field} currentName={currentName} onDone={() => setReviewing(null)}/>
    : null;

  return <PortalLayout active="stash">
    <Link href="/stash" className="back-link" data-testid="link-back-stash"><ArrowLeft size={16}/> Back to stash</Link>
    <PageHeading title={yarn ? yarnName(yarn) : 'Add yarn'} action={yarn ? <button className="icon-button danger-icon" aria-label="Delete yarn" title="Delete yarn" onClick={() => setConfirmDelete(true)} data-testid="button-delete-yarn"><Trash2 size={17}/></button> : undefined}/>
    {offer && <div className="skein-suggestion loom-card rename-offer" role="status" data-testid="rename-offer">
      <p><b>Saved.</b> {renameOfferText(offer)}{errors.save && <span className="field-error" role="alert"> {errors.save}</span>}</p>
      <div className="skein-suggestion-actions">
        <button type="button" className="button button-quiet button-small" disabled={renaming} onClick={() => void answerOffer(false)} data-testid="button-keep-other-names">Keep as they are</button>
        <button type="button" className="button button-primary button-small" disabled={renaming} onClick={() => void answerOffer(true)} data-testid="button-rename-others">{renaming ? 'Renaming…' : 'Rename them too'}</button>
      </div>
    </div>}
    {archiveOffer && <ArchiveNudge yarn={archiveOffer} onDone={answerArchive}/>}
    {yarn?.archivedAt && !offer && !archiveOffer && <ArchivedNote item={yarn} kind={yarnArchive} text="This yarn is all used up. Bring it back if you have more." onRestored={() => setLocation('/stash')}/>}
    {confirmDelete && <div className="confirm-banner"><div><b>Remove this yarn from your stash?</b><span>Its photo will be deleted too.</span></div><button className="button button-quiet" onClick={() => setConfirmDelete(false)}>Cancel</button><button className="button button-danger" onClick={deleteYarn} disabled={remove.isPending} data-testid="button-confirm-delete-yarn">{remove.isPending ? 'Removing…' : 'Remove yarn'}</button></div>}
    {!offer && !archiveOffer && <form className="project-form loom-card" onSubmit={save} noValidate>
      <div className="stash-form-top">
        <div className="field-block stash-photo-field">
          <label htmlFor="stash-photo">Photo <b>*</b></label>
          <label className={`stash-photo-picker${photoShown ? ' has-photo' : ''}`} htmlFor="stash-photo">
            {photoShown ? <img src={photoShown} alt="Yarn photo"/> : <span><Camera size={22}/>Add a photo</span>}
            <ColorDot color={draft.generalColor} className="stash-photo-dot"/>
          </label>
          <input id="stash-photo" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setPhoto(event.target.files?.[0] ?? null); setErrors(({ photo: _photo, ...rest }) => rest); }} data-testid="input-stash-photo"/>
          {photoShown && <label htmlFor="stash-photo" className="stash-photo-change">Change photo</label>}
          {errors.photo && <span className="field-error">{errors.photo}</span>}
        </div>
        <div className="stash-names">
          <div className="field-block"><span className="label-row"><label htmlFor="stash-brand">Brand <b>*</b></label>{reviewButton('brand')}</span>{reviewForm('brand', yarn?.brand ?? null)}<input id="stash-brand" list="stash-brand-options" maxLength={80} placeholder="e.g. Lion Brand" value={draft.brand} onChange={(event) => set({ brand: event.target.value })} autoComplete="off" data-testid="input-stash-brand"/><datalist id="stash-brand-options">{catalog.data?.brands.map((name) => <option key={name} value={name}/>)}</datalist><DidYouMean suggestion={catalog.data?.suggestions.brand} typed={draft.brand} renamingFrom={yarn?.brand} onAccept={(brand) => set({ brand })} testId="button-did-you-mean-brand"/>{errors.brand && <span className="field-error">{errors.brand}</span>}</div>
          <div className="field-block"><span className="label-row"><label htmlFor="stash-color">Color</label>{reviewButton('color')}</span>{reviewForm('color', yarn?.color ?? null)}<input id="stash-color" list="stash-color-options" maxLength={80} placeholder="e.g. Fisherman" value={draft.color} onChange={(event) => set({ color: event.target.value })} autoComplete="off" data-testid="input-stash-color"/><datalist id="stash-color-options">{catalog.data?.colors.map((item) => <option key={item.name} value={item.name}/>)}</datalist><DidYouMean suggestion={catalog.data?.suggestions.color} typed={draft.color} renamingFrom={yarn?.color} onAccept={(color) => set({ color })} testId="button-did-you-mean-color"/></div>
        </div>
      </div>
      <div className="form-grid stash-form-grid">
        <GeneralColorPicker value={draft.generalColor} onChange={(generalColor) => set({ generalColor })}/>
        <WeightWheelField value={draft.weight} onChange={(weight) => set({ weight })}/>
        <div className="tap-rows field-wide"><div className="tap-row"><button type="button" className="tap-row-trigger" aria-expanded={showMore} onClick={() => setMoreOpen((open) => !open)} data-testid="button-stash-more"><b>More details</b><span className="tap-row-add">{showMore ? 'Hide' : 'Sub brand, link, blend, skeins'} {showMore ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}</span></button></div></div>
        {showMore && <>
          <div className="field-block"><span className="label-row"><label htmlFor="stash-sub-brand">Sub brand</label>{reviewButton('sub_brand')}</span>{reviewForm('sub_brand', yarn?.subBrand ?? null)}<input id="stash-sub-brand" list="stash-sub-brand-options" maxLength={80} placeholder="e.g. Wool-Ease" value={draft.subBrand} onChange={(event) => set({ subBrand: event.target.value })} autoComplete="off" data-testid="input-stash-sub-brand"/><datalist id="stash-sub-brand-options">{catalog.data?.subBrands.map((line) => <option key={line.name} value={line.name}/>)}</datalist><DidYouMean suggestion={catalog.data?.suggestions.subBrand} typed={draft.subBrand} renamingFrom={yarn?.subBrand} onAccept={(subBrand) => set({ subBrand })} testId="button-did-you-mean-sub-brand"/></div>
          <div className="field-block"><label htmlFor="stash-link">Brand page link</label><input id="stash-link" type="url" placeholder="https://" value={draft.brandLink} onChange={(event) => set({ brandLink: event.target.value })} data-testid="input-stash-link"/>{errors.link && <span className="field-error">{errors.link}</span>}</div>
          <BlendFields value={draft.blend} onChange={(blend) => set({ blend })} fibers={fibers} error={errors.blend ?? ''}/>
          <div className="field-block"><label htmlFor="stash-skeins-purchased">Skeins purchased</label><input id="stash-skeins-purchased" inputMode="decimal" placeholder="e.g. 4" value={draft.skeinsPurchased} onChange={(event) => changePurchased(event.target.value)} data-testid="input-skeins-purchased"/></div>
          <div className="field-block"><label htmlFor="stash-skeins-left">Skeins left</label><input id="stash-skeins-left" inputMode="decimal" placeholder={draft.skeinsPurchased || 'Same as purchased'} value={draft.skeinsLeft} onChange={(event) => { setLeftTouched(true); setLeftNudge(null); set({ skeinsLeft: event.target.value }); }} data-testid="input-skeins-left"/>
            {leftNudge && <span className="gentle-nudge" role="status" data-testid="skeins-left-nudge">Skeins left is now {leftNudge.to} (was {leftNudge.from}). Look right? <button type="button" onClick={() => setLeftNudge(null)} data-testid="button-skeins-left-ok">Looks right</button></span>}
          </div>
          {errors.skeins && <span className="field-error field-wide">{errors.skeins}</span>}
        </>}
      </div>
      <NameReviewList reviews={reviews.data ?? []}/>
      {errors.save && <p className="mutation-error" role="alert">{errors.save}</p>}
      <div className="form-actions"><Link href="/stash" className="button button-quiet">Cancel</Link><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-yarn">{saving ? 'Saving…' : yarn ? 'Save changes' : 'Add to stash'}{!saving && <ArrowRight size={16}/>}</button></div>
    </form>}
  </PortalLayout>;
}

function FabricCard({ fabric }: { fabric: StashFabric }) {
  return <Link href={`/sewing/fabric/${fabric.id}`} className="fabric-card lift" data-testid={`card-fabric-${fabric.id}`}>
    <span className="fabric-swatch"><FabricPrintImage fabric={fabric} alt={`${fabricName(fabric)} print`} needsPhotoLabel/><ColorDot color={fabric.generalColor} noun="fabric" className="stash-photo-dot"/></span>
    <span className="fabric-card-body">
      <h3>{fabricName(fabric)}</h3>
      {fabric.construction && <span className="fabric-card-meta">{labelFor(fabricConstructions, fabric.construction)}</span>}
      {fabricSize(fabric) && <span className="fabric-card-size">{fabricSize(fabric)}</span>}
    </span>
  </Link>;
}

function FabricStashPage() {
  const [search, setSearch] = useState('');
  const urlType = new URLSearchParams(useSearch()).get('type') ?? '';
  const [fabricType, setFabricType] = useState(fabricTypes.some((item) => item.value === urlType) ? urlType : '');
  const [print, setPrint] = useState('');
  const [color, setColor] = useState('');
  const [archived, setArchived] = useState(false);
  const params = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(fabricType ? { fabricType: fabricType as FabricType } : {}),
    ...(print ? { print: print as FabricPrint } : {}),
    ...(color ? { generalColor: color as GeneralColor } : {}),
    ...(archived ? { archived: true } : {}),
  };
  const clearFilters = () => { setSearch(''); setFabricType(''); setPrint(''); setColor(''); setArchived(false); };
  const query = useGetStashFabrics(params, { query: { queryKey: getGetStashFabricsQueryKey(params) } });
  const filtered = Boolean(search || fabricType || print || color);
  return <PortalLayout active="fabric">
    <PageHeading title="Fabric stash" action={<Link href="/sewing/fabric/new" className="button button-primary" data-testid="link-add-fabric"><Plus size={17}/> Add fabric</Link>}/>
    <div className="catalog-tools">
      <label className="search-box"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by type or notes…" aria-label="Search your fabric" data-testid="input-search-fabric"/>{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/></button>}</label>
      <label className="select-wrap"><Filter size={15}/><select aria-label="Filter by fabric type" value={fabricType} onChange={(event) => setFabricType(event.target.value)} data-testid="select-fabric-type-filter"><option value="">Every type</option>{fabricTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
      <label className="select-wrap"><Sparkles size={15}/><select aria-label="Filter by print" value={print} onChange={(event) => setPrint(event.target.value)} data-testid="select-fabric-print-filter"><option value="">Every print</option>{fabricPrints.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
      <label className="select-wrap">{color ? <ColorDot color={color as GeneralColor} noun="fabric"/> : <Palette size={15}/>}<select aria-label="Filter by color" value={color} onChange={(event) => setColor(event.target.value)} data-testid="select-fabric-color-filter"><option value="">Every color</option>{generalColors.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
      <button type="button" className={`starred-filter${archived ? ' is-active' : ''}`} aria-pressed={archived} onClick={() => setArchived(!archived)} data-testid="button-archive-filter"><Archive size={14}/> Archive</button>
      {(filtered || archived) && <button className="clear-filters" onClick={clearFilters} data-testid="button-clear-fabric-filters">Clear filters</button>}
    </div>
    <div className="catalog-result-caption">{query.data ? <><b>{query.data.length}</b> {archived ? 'in your Archive' : query.data.length === 1 ? 'fabric' : 'fabrics'}</> : null}</div>
    {query.isLoading ? <div className="fabric-grid">{[0, 1, 2].map((item) => <div className="card-skeleton" key={item}/>)}</div>
      : query.isError ? <QueryProblem retry={() => query.refetch()}/>
      : query.data?.length ? <div className="fabric-grid">{query.data.map((fabric) => <FabricCard key={fabric.id} fabric={fabric}/>)}</div>
      : archived && !filtered ? <div className="no-results"><Archive size={23}/><h3>Nothing in your Archive</h3><p>Fabric you’ve used up can be moved here.</p></div>
      : filtered ? <div className="no-results"><Search size={23}/><h3>No fabric matches</h3><p>Try a different search or clear a filter.</p><button className="button button-outline" onClick={clearFilters}>Reset filters</button></div>
      : <div className="empty-projects"><h3>No fabric yet</h3><p>Add your first fabric to start your stash.</p><Link href="/sewing/fabric/new" className="button button-primary" data-testid="link-add-first-fabric"><Plus size={16}/> Add fabric</Link></div>}
  </PortalLayout>;
}

// A photo already saved on the fabric, by its place in the list, or a new
// file waiting to upload.
type FabricPhotoSlot = { kind: 'kept'; index: number } | { kind: 'new'; file: File; preview: string };

type FabricDraft = {
  fabricType: FabricType | ''; construction: FabricConstruction | null; print: FabricPrint | ''; generalColor: GeneralColor | null;
  unit: FabricUnit; amount: string; amountLeft: string; width: string; preWashed: boolean | null; notes: string; care: FabricCare;
};

function draftFromFabric(fabric?: StashFabric): FabricDraft {
  return {
    fabricType: fabric?.fabricType ?? '', construction: fabric?.construction ?? null, print: fabric?.print ?? '', generalColor: fabric?.generalColor ?? null,
    unit: fabric?.unit ?? 'meters', amount: fabric?.amount === null || !fabric ? '' : String(fabric.amount),
    amountLeft: fabric?.amountLeft === null || !fabric ? '' : String(fabric.amountLeft),
    width: fabric?.width === null || !fabric ? '' : String(fabric.width), preWashed: fabric?.preWashed ?? null, notes: fabric?.notes ?? '',
    care: careFrom(fabric),
  };
}

function FabricFormPage({ fabricId }: { fabricId?: string }) {
  const existing = useGetStashFabric(fabricId ?? '', { query: { enabled: Boolean(fabricId), queryKey: getGetStashFabricQueryKey(fabricId ?? '') } });
  if (fabricId && existing.isLoading) return <PortalLayout active="fabric"><LoadingScreen label="Finding this fabric…"/></PortalLayout>;
  if (fabricId && (existing.isError || !existing.data)) return <PortalLayout active="fabric"><QueryProblem retry={() => existing.refetch()} message="We couldn’t find this fabric."/></PortalLayout>;
  return <FabricForm fabric={existing.data} key={existing.data?.id ?? 'new'}/>;
}

function FabricForm({ fabric }: { fabric?: StashFabric }) {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const create = useCreateStashFabric();
  const update = useUpdateStashFabric();
  const remove = useDeleteStashFabric();
  const [draft, setDraft] = useState<FabricDraft>(() => draftFromFabric(fabric));
  const [photos, setPhotos] = useState<FabricPhotoSlot[]>(() => Array.from({ length: fabric?.photoCount ?? 0 }, (_, index) => ({ kind: 'kept', index })));
  const [errors, setErrors] = useState<Partial<Record<'photo' | 'type' | 'size' | 'save', string>>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (change: Partial<FabricDraft>) => setDraft((current) => ({ ...current, ...change }));
  const unit = fabricUnits.find((item) => item.value === draft.unit) ?? fabricUnits[0];
  // Amount left follows a change to amount bought until the maker types
  // their own number, with a gentle note saying what changed.
  const [leftTouched, setLeftTouched] = useState(false);
  const [leftNudge, setLeftNudge] = useState<{ from: number; to: number } | null>(null);
  const changeAmount = (value: string) => {
    const change: Partial<FabricDraft> = { amount: value };
    if (fabric && !leftTouched) {
      const amount = sizeForApi(value);
      const after = typeof amount === 'number' ? skeinsLeftAfter(fabric.amount, fabric.amountLeft, amount) : null;
      const rounded = after === null ? null : Math.round(after * 100) / 100;
      change.amountLeft = rounded === null ? (fabric.amountLeft === null ? '' : String(fabric.amountLeft)) : String(rounded);
      setLeftNudge(rounded === null || fabric.amountLeft === null ? null : { from: fabric.amountLeft, to: rounded });
    }
    set(change);
    setErrors(({ size: _size, ...rest }) => rest);
  };
  const [archiveOffer, setArchiveOffer] = useState<StashFabric | null>(null);
  // An archived fabric that looks like the one being added, waiting for the
  // maker to say whether it's the same piece.
  const [sameFabric, setSameFabric] = useState<{ match: StashFabric; similarPhoto: boolean | null; data: CreateStashFabric } | null>(null);

  useEffect(() => () => photos.forEach((slot) => { if (slot.kind === 'new') URL.revokeObjectURL(slot.preview); }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const addPhotos = (files: FileList | null, replace?: number) => {
    const chosen = [...(files ?? [])];
    const bad = chosen.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024);
    if (bad) { setErrors((current) => ({ ...current, photo: 'Choose JPEG, PNG, or WebP photos up to 10 MB.' })); return; }
    setErrors(({ photo: _photo, ...rest }) => rest);
    setPhotos((current) => {
      const slots = chosen.map((file): FabricPhotoSlot => ({ kind: 'new', file, preview: URL.createObjectURL(file) }));
      if (replace !== undefined) {
        const next = [...current];
        const old = next[replace];
        if (old?.kind === 'new') URL.revokeObjectURL(old.preview);
        next[replace] = slots[0]!;
        return next;
      }
      return [...current, ...slots].slice(0, maxFabricPhotos);
    });
  };
  const removePhoto = (index: number) => setPhotos((current) => {
    const old = current[index];
    if (old?.kind === 'new') URL.revokeObjectURL(old.preview);
    return current.filter((_, place) => place !== index);
  });
  const photoSrc = (slot: FabricPhotoSlot) => slot.kind === 'new' ? slot.preview : fabric ? fabricPhotoUrl(fabric, slot.index) : '';

  const done = (saved?: StashFabric | void) => {
    // Archived fabric isn't added to the stash list, only updated where it's shown.
    if (saved) showSaved(client, { list: getGetStashFabricsQueryKey(), item: getGetStashFabricQueryKey(saved.id) }, saved, { insert: !saved.archivedAt });
    else if (fabric) showRemoved(client, getGetStashFabricsQueryKey(), fabric.id);
    if (saved?.restored) showSignpost(`Welcome back: your ${fabricName(saved).toLowerCase()} was in your Archive, so it’s back in your stash with your new details.`);
    void client.invalidateQueries({ queryKey: getGetMyCraftsQueryKey() });
    refreshPaths(client, '/api/sewing-projects', '/api/sewing-overview');
    // Offer the Archive when this edit used the last of the fabric.
    if (fabric && saved && !saved.archivedAt && fabricUsedUp(saved) && !fabricUsedUp(fabric)) { setArchiveOffer(saved); return; }
    setLocation('/sewing/fabric');
  };
  const saveError = (error: unknown) => setErrors({ save: (error as { data?: { error?: string } })?.data?.error ?? 'We couldn’t save this fabric just now. Please try again.' });
  const answerSame = (same: boolean) => {
    if (!sameFabric) return;
    setSaving(true);
    create.mutate(
      { data: { ...sameFabric.data, ...(same ? { restoreId: sameFabric.match.id } : { addAsNew: true }) } },
      { onSuccess: done, onError: (error) => { setSameFabric(null); saveError(error); }, onSettled: () => setSaving(false) },
    );
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (!photos.length) nextErrors.photo = 'Add a photo of the print.';
    if (!draft.fabricType) nextErrors.type = 'Choose the fabric type.';
    const amount = sizeForApi(draft.amount);
    const left = sizeForApi(draft.amountLeft);
    const width = sizeForApi(draft.width);
    if (amount === 'invalid' || width === 'invalid' || left === 'invalid') nextErrors.size = 'Enter amounts between 0 and 999, like 2.5.';
    else if (left !== null && amount === null) nextErrors.size = 'Enter how much you bought first.';
    else if (left !== null && amount !== null && left > amount) nextErrors.size = 'Amount left can’t be more than amount bought.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !draft.fabricType || amount === 'invalid' || width === 'invalid' || left === 'invalid') return;

    setSaving(true);
    let photoPaths: string[];
    try {
      photoPaths = await Promise.all(photos.map(async (slot) => {
        if (slot.kind === 'kept') return `keep:${slot.index}`;
        const contentType = slot.file.type as 'image/jpeg' | 'image/png' | 'image/webp';
        const upload = await requestFabricPhotoUpload({ name: slot.file.name || 'fabric-photo', size: slot.file.size, contentType });
        const uploaded = await fetch(upload.uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: slot.file });
        if (!uploaded.ok) throw new Error('The photo upload did not finish.');
        return upload.photoPath;
      }));
    } catch {
      setErrors({ photo: 'We couldn’t upload those photos. Please try again.' });
      setSaving(false);
      return;
    }
    const data = {
      fabricType: draft.fabricType, construction: draft.construction, print: draft.print || null, generalColor: draft.generalColor,
      unit: draft.unit, amount, amountLeft: left, width, preWashed: draft.preWashed, ...draft.care, notes: draft.notes.trim() || null, photoPaths,
    };
    if (fabric) {
      update.mutate({ fabricId: fabric.id, data }, { onSuccess: done, onError: saveError, onSettled: () => setSaving(false) });
      return;
    }
    create.mutate({ data }, {
      onSuccess: done,
      onError: (error) => {
        // A fabric in the Archive looks like this one: ask before adding.
        const found = (error as { data?: { match?: StashFabric; similarPhoto?: boolean | null } })?.data;
        if (found?.match) setSameFabric({ match: found.match, similarPhoto: found.similarPhoto ?? null, data });
        else saveError(error);
      },
      onSettled: () => setSaving(false),
    });
  };

  const deleteFabric = () => fabric && remove.mutate({ fabricId: fabric.id }, { onSuccess: () => done() });
  const [main, ...extras] = photos;

  return <PortalLayout active="fabric">
    <Link href="/sewing/fabric" className="back-link" data-testid="link-back-fabric"><ArrowLeft size={16}/> Back to fabric</Link>
    <PageHeading title={fabric ? fabricName(fabric) : 'Add fabric'} action={fabric ? <button className="icon-button danger-icon" aria-label="Delete fabric" title="Delete fabric" onClick={() => setConfirmDelete(true)} data-testid="button-delete-fabric"><Trash2 size={17}/></button> : undefined}/>
    {confirmDelete && <div className="confirm-banner"><div><b>Remove this fabric from your stash?</b><span>Its photos will be deleted too.</span></div><button className="button button-quiet" onClick={() => setConfirmDelete(false)}>Cancel</button><button className="button button-danger" onClick={deleteFabric} disabled={remove.isPending} data-testid="button-confirm-delete-fabric">{remove.isPending ? 'Removing…' : 'Remove fabric'}</button></div>}
    {archiveOffer && <UsedUpNudge item={archiveOffer} kind={fabricArchive} onDone={() => setLocation('/sewing/fabric')}/>}
    {sameFabric && <div className="skein-suggestion loom-card same-fabric" role="status" data-testid="same-fabric-check">
      <div className="same-fabric-photos">
        {main && <figure><img src={photoSrc(main)} alt="The print you’re adding"/><figcaption>Adding</figcaption></figure>}
        <figure><FabricPrintImage fabric={sameFabric.match} alt={`${fabricName(sameFabric.match)} print in your Archive`}/><figcaption>In your Archive</figcaption></figure>
      </div>
      <p><b>Same fabric?</b> {sameFabric.similarPhoto ? 'This looks like' : 'This matches'} the {fabricName(sameFabric.match).toLowerCase()} in your Archive. If it’s the same, we’ll bring it back with these details instead of adding a copy.</p>
      <div className="skein-suggestion-actions">
        <button type="button" className="button button-quiet button-small" disabled={saving} onClick={() => answerSame(false)} data-testid="button-different-fabric">No, add it as new</button>
        <button type="button" className="button button-primary button-small" disabled={saving} onClick={() => answerSame(true)} data-testid="button-same-fabric">{saving ? 'Saving…' : 'Yes, bring it back'}</button>
      </div>
    </div>}
    {fabric?.archivedAt && !archiveOffer && <ArchivedNote item={fabric} kind={fabricArchive} text="This fabric is all used up. Bring it back if you have more." onRestored={() => setLocation('/sewing/fabric')}/>}
    {!archiveOffer && !sameFabric && <form className="project-form loom-card fabric-form" onSubmit={save} noValidate>
      <div className="fabric-photos">
        <div className="field-block">
          <label htmlFor="fabric-photo-main">Print close-up <b>*</b></label>
          <label className={`fabric-photo-main${main ? ' has-photo' : ''}`} htmlFor="fabric-photo-main">
            {main ? <img src={photoSrc(main)} alt="Print close-up"/> : <span><Camera size={24}/>Add a close-up of the print</span>}
          </label>
          <input id="fabric-photo-main" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { addPhotos(event.target.files, main ? 0 : undefined); event.target.value = ''; }} data-testid="input-fabric-photo-main"/>
          {main && <label htmlFor="fabric-photo-main" className="stash-photo-change">Change photo</label>}
        </div>
        <div className="field-block">
          <label htmlFor="fabric-photo-more">More photos</label>
          <div className="fabric-photo-extras">
            {extras.map((slot, place) => <span key={place} className="fabric-photo-extra"><img src={photoSrc(slot)} alt={`Fabric photo ${place + 2}`}/><button type="button" aria-label={`Remove photo ${place + 2}`} onClick={() => removePhoto(place + 1)} data-testid={`button-remove-fabric-photo-${place + 2}`}><X size={14}/></button></span>)}
            {main && photos.length < maxFabricPhotos && <label className="fabric-photo-extra fabric-photo-add" htmlFor="fabric-photo-more"><Plus size={18}/><span>Add</span></label>}
          </div>
          <input id="fabric-photo-more" className="visually-hidden" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={!main || photos.length >= maxFabricPhotos} onChange={(event) => { addPhotos(event.target.files); event.target.value = ''; }} data-testid="input-fabric-photo-more"/>
          <span className="field-hint">Up to three more, like the full piece or the drape.</span>
        </div>
        {errors.photo && <span className="field-error field-wide">{errors.photo}</span>}
      </div>
      <div className="form-grid">
        <OptionWheelField id="fabric-type" label="Fabric type" required options={fabricTypes} value={draft.fabricType} onChange={(fabricType) => { set({ fabricType }); setErrors(({ type: _type, ...rest }) => rest); }} icon={Layers3} placeholder="Choose a type" testId="select-fabric-type" error={errors.type}/>
        <div className="field-block"><label id="fabric-construction-label">Woven or knit</label><div className="segmented" role="radiogroup" aria-labelledby="fabric-construction-label">{fabricConstructions.map((item) => <button key={item.value} type="button" role="radio" aria-checked={draft.construction === item.value} className={draft.construction === item.value ? 'selected' : ''} onClick={() => set({ construction: draft.construction === item.value ? null : item.value })} data-testid={`button-construction-${item.value}`}>{item.label}</button>)}</div></div>
        <OptionWheelField id="fabric-print" label="Print" options={fabricPrints} value={draft.print} onChange={(print) => set({ print })} icon={Sparkles} placeholder="Choose a print" testId="select-fabric-print"/>
        <GeneralColorPicker value={draft.generalColor} onChange={(generalColor) => set({ generalColor })}/>
        <div className="field-block"><label id="fabric-unit-label">Measured in</label><div className="segmented" role="radiogroup" aria-labelledby="fabric-unit-label">{fabricUnits.map((item) => <button key={item.value} type="button" role="radio" aria-checked={draft.unit === item.value} className={draft.unit === item.value ? 'selected' : ''} onClick={() => set({ unit: item.value })} data-testid={`button-unit-${item.value}`}>{item.label}</button>)}</div></div>
        <div className="field-block"><label id="fabric-washed-label">Pre-washed</label><div className="segmented" role="radiogroup" aria-labelledby="fabric-washed-label">{([[true, 'Yes'], [false, 'No']] as const).map(([value, label]) => <button key={label} type="button" role="radio" aria-checked={draft.preWashed === value} className={draft.preWashed === value ? 'selected' : ''} onClick={() => set({ preWashed: draft.preWashed === value ? null : value })} data-testid={`button-prewashed-${label.toLowerCase()}`}>{label}</button>)}</div></div>
        <div className="field-block"><label htmlFor="fabric-amount">Amount bought</label><span className="input-with-unit"><input id="fabric-amount" inputMode="decimal" placeholder="e.g. 2.5" value={draft.amount} onChange={(event) => changeAmount(event.target.value)} data-testid="input-fabric-amount"/><i>{unit.amount}</i></span></div>
        <div className="field-block"><label htmlFor="fabric-amount-left">Amount left</label><span className="input-with-unit"><input id="fabric-amount-left" inputMode="decimal" placeholder={draft.amount || 'Same as bought'} value={draft.amountLeft} onChange={(event) => { setLeftTouched(true); setLeftNudge(null); set({ amountLeft: event.target.value }); setErrors(({ size: _size, ...rest }) => rest); }} data-testid="input-fabric-amount-left"/><i>{unit.amount}</i></span>
          {leftNudge && <span className="gentle-nudge" role="status" data-testid="fabric-left-nudge">Amount left is now {leftNudge.to} {unit.amount} (was {leftNudge.from}). Look right? <button type="button" onClick={() => setLeftNudge(null)} data-testid="button-fabric-left-ok">Looks right</button></span>}
        </div>
        <div className="field-block"><label htmlFor="fabric-width">Width</label><span className="input-with-unit"><input id="fabric-width" inputMode="decimal" placeholder={draft.unit === 'meters' ? 'e.g. 145' : 'e.g. 58'} value={draft.width} onChange={(event) => { set({ width: event.target.value }); setErrors(({ size: _size, ...rest }) => rest); }} data-testid="input-fabric-width"/><i>{unit.width}</i></span></div>
        {errors.size && <span className="field-error field-wide">{errors.size}</span>}
        <div className="field-block field-wide"><label htmlFor="fabric-notes">Notes</label><textarea id="fabric-notes" rows={3} maxLength={1000} placeholder="Where it's from, what it's for…" value={draft.notes} onChange={(event) => set({ notes: event.target.value })} data-testid="input-fabric-notes"/></div>
        <CareField value={draft.care} onChange={(care) => set({ care })}/>
      </div>
      {errors.save && <p className="mutation-error" role="alert">{errors.save}</p>}
      <div className="form-actions"><Link href="/sewing/fabric" className="button button-quiet">Cancel</Link><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-fabric">{saving ? 'Saving…' : fabric ? 'Save changes' : 'Add to stash'}{!saving && <ArrowRight size={16}/>}</button></div>
    </form>}
  </PortalLayout>;
}

// The picture on a sewing project's card: the note photo or fabric the maker
// picked, or the first fabric's print until they pick one, or the name when
// the project has no fabric yet.
function SewingCardArt({ project, className = '', pinned = false }: { project: SewingProject; className?: string; pinned?: boolean }) {
  const photoClass = pinned ? 'detail-pinned-photo' : `board-tile-photo ${className}`;
  if (project.cardPhotoEntryId) {
    return <span className={photoClass} data-testid={`img-card-photo-${project.id}`}><img src={sewingNotePhotoUrl(project.id, project.cardPhotoEntryId)} alt={project.title}/></span>;
  }
  const fabric = project.fabrics.find((item) => item.stashFabricId === project.cardPhotoFabricId)?.fabric ?? project.fabrics[0]?.fabric;
  return fabric
    ? <span className={photoClass}><FabricPrintImage fabric={fabric} alt={`${fabricName(fabric)} print`}/></span>
    : <NameTile name={project.title} craft="sewing" className={className}/>;
}

function SewingProjectCard({ project }: { project: SewingProject }) {
  const style = { '--tilt': `${tiltFor(project.title)}deg` } as CSSProperties;
  return <div className="board-tile-wrap" style={style}><Link href={`/sewing/projects/${project.id}`} className="board-tile" data-testid={`card-sewing-project-${project.id}`}>
    <SewingCardArt project={project} className={`board-tile-art board-shape-${nameHash(project.title) % 3}`}/>
    <h3 className="visually-hidden">{project.title}</h3>
    <span className="board-tile-meta"><span className={`board-status board-status-${project.status}`}>{statusLabels[project.status]}</span>{project.status !== 'completed' && project.status !== 'planning' && <span>{labelFor(sewingStages, project.stage)}</span>}</span>
    {(project.patternName || project.sizeMade) && <span className="board-tile-meta board-tile-detail">{[project.patternName, project.sizeMade && `Size ${project.sizeMade}`].filter(Boolean).join(' · ')}</span>}
  </Link></div>;
}

function EmptySewingProjects({ compact = false }: { compact?: boolean }) {
  return <div className={`empty-projects ${compact ? 'empty-compact' : ''}`}><h3>No sewing projects yet</h3><p>Start a project to track it from prep to finish.</p><Link href="/sewing/projects/new" className="button button-primary" data-testid="link-create-first-sewing-project"><Plus size={16}/> Start a project</Link></div>;
}

function SewingOverviewPage() {
  const query = useGetSewingOverview({ query: { queryKey: getGetSewingOverviewQueryKey() } });
  const data = query.data;
  const { user } = useUser();
  const name = user?.firstName || 'maker';
  const onTheTable = data ? [...data.recentProjects].sort((a, b) => Number(b.status === 'in_progress') - Number(a.status === 'in_progress')) : [];
  const pickUp = data?.recentProjects.find((project) => project.status === 'in_progress');
  return <PortalLayout active="sewing">
    <OverviewGreeting name={name} newProject={<Link href="/sewing/projects/new" className="button button-primary" data-testid="link-new-sewing-project"><Plus size={17}/> New project</Link>}>
      {data && <>
        <Link href="/sewing/projects?status=in_progress" data-testid="link-sewing-stat-in-progress">{data.inProgress} in progress</Link>
        <Link href="/sewing/projects?status=completed" data-testid="link-sewing-stat-finished">{data.finished} finished</Link>
        <Link href="/sewing/fabric" data-testid="link-sewing-stat-fabric">{data.fabricPieces} {data.fabricPieces === 1 ? 'fabric' : 'fabrics'}{data.fabricPieces > 0 && <> (<span data-testid="text-fabric-length">{fabricAmount(data.fabricLength, data.fabricUnit)} in your stash</span>)</>}</Link>
      </>}
    </OverviewGreeting>
    <div className="overview-top">
      <WeeklyGoalCard studio="sewing"/>
      {pickUp && <PinnedSwatch tilt={-1.5} pin={3} tone={3} className="pick-up" testId="card-pick-up">
        <small>Pick up where you left off</small>
        <Link href={`/sewing/projects/${pickUp.id}`} className="pick-up-title" data-testid="link-pick-up">{pickUp.title} · {labelFor(sewingStages, pickUp.stage)}</Link>
      </PinnedSwatch>}
    </div>
    {query.isLoading ? <div className="dashboard-loading"><div className="stat-skeleton"/><div className="stat-skeleton"/><div className="stat-skeleton"/></div> : query.isError || !data ? <QueryProblem retry={() => query.refetch()}/> : <>
      <StitchDivider/>
      <section className="overview-board" aria-labelledby="overview-table-title">
        <div className="section-heading"><h2 className="serif" id="overview-table-title">On the table</h2><Link href="/sewing/projects" className="quiet-link" data-testid="link-view-all-sewing-projects">All projects <ArrowRight size={15}/></Link></div>
        {onTheTable.length ? <div className="floating-board floating-board-row">{onTheTable.slice(0, 5).map((project) => <SewingProjectCard key={project.id} project={project}/>)}</div> : <EmptySewingProjects compact/>}
      </section>
      <StitchDivider/>
      <section className="stage-board" aria-labelledby="stage-board-title">
        <h2 className="serif" id="stage-board-title">Projects by stage</h2>
        <ol className="stage-board-steps">
          {data.stages.map((entry) => <li key={entry.stage} className={entry.count ? 'has-projects' : ''} data-testid={`stage-count-${entry.stage}`}><strong>{entry.count}</strong><span>{labelFor(sewingStages, entry.stage)}</span></li>)}
        </ol>
      </section>
      {data.fabricTypes.length > 0 && <section className="fabric-type-chart loom-card" aria-labelledby="fabric-type-chart-title">
        <h2 className="serif" id="fabric-type-chart-title">Fabric by type</h2>
        <ul>{data.fabricTypes.map((entry) => <li key={entry.fabricType}>
          <Link href={`/sewing/fabric?type=${entry.fabricType}`} className="fabric-type-bar" data-testid={`link-fabric-type-${entry.fabricType}`}>
            <span className="fabric-type-name">{labelFor(fabricTypes, entry.fabricType)}</span>
            <span className="fabric-type-track"><i style={{ width: `${(entry.count / data.fabricTypes[0]!.count) * 100}%` }}/></span>
            <strong>{entry.count}</strong>
          </Link>
        </li>)}</ul>
      </section>}
    </>}
  </PortalLayout>;
}

function SewingProjectsPage() {
  const [search, setSearch] = useState('');
  const [, setLocation] = useLocation();
  const urlStatus = new URLSearchParams(useSearch()).get('status') ?? '';
  const status = projectStatuses.includes(urlStatus as ProjectStatus) ? urlStatus : '';
  const setStatus = (value: string) => setLocation(value ? `/sewing/projects?status=${value}` : '/sewing/projects', { replace: true });
  const params = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status ? { status: status as ProjectStatus } : {}),
  };
  const clearFilters = () => { setSearch(''); setStatus(''); };
  const query = useGetSewingProjects(params, { query: { queryKey: getGetSewingProjectsQueryKey(params) } });
  return <PortalLayout active="sewingProjects">
    <PageHeading title="Projects" action={<Link href="/sewing/projects/new" className="button button-primary" data-testid="link-add-sewing-project"><Plus size={17}/> New project</Link>}/>
    <StatusWords status={status} onStatus={setStatus}/>
    <div className="catalog-tools">
      <label className="search-box"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, pattern or size…" aria-label="Search sewing projects" data-testid="input-search-sewing-projects"/>{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/></button>}</label>
      {(search || status) && <button className="clear-filters" onClick={clearFilters} data-testid="button-clear-sewing-filters">Clear filters</button>}
    </div>
    <div className="catalog-result-caption">{query.data ? <><b>{query.data.length}</b> {query.data.length === 1 ? 'project' : 'projects'}</> : null}</div>
    {query.isLoading ? <div className="sewing-card-grid">{[0, 1, 2].map((item) => <div className="card-skeleton" key={item}/>)}</div>
      : query.isError ? <QueryProblem retry={() => query.refetch()}/>
      : query.data?.length ? <div className="floating-board">{query.data.map((project) => <SewingProjectCard key={project.id} project={project}/>)}</div>
      : search || status ? <div className="no-results"><Search size={23}/><h3>No projects match</h3><p>Try a different search or clear a filter.</p><button className="button button-outline" onClick={clearFilters}>Reset filters</button></div>
      : <EmptySewingProjects/>}
  </PortalLayout>;
}

type SewingFabricDraft = { fabric: StashFabric; amountUsed: string };
type SewingDraft = {
  title: string; status: ProjectStatus; pattern: ChosenPattern | null; sizeMade: string;
  fitChanges: string; notes: string; fabrics: SewingFabricDraft[];
  needleType: SewingNeedleType | null; needleSize: SewingNeedleSize | null; threadColor: GeneralColor | null; tools: SewingTool[];
  machineSettings: SewingMachineSetting[];
};

function draftFromSewingProject(project?: SewingProject): SewingDraft {
  return {
    title: project?.title ?? '', status: project?.status ?? 'planning',
    pattern: project?.patternId && project.patternName ? { id: project.patternId, name: project.patternName, designer: project.patternDesigner } : null,
    sizeMade: project?.sizeMade ?? '', fitChanges: project?.fitChanges ?? '',
    notes: project?.notes ?? '',
    fabrics: project?.fabrics.map((item) => ({ fabric: item.fabric, amountUsed: item.amountUsed === null ? '' : String(item.amountUsed) })) ?? [],
    needleType: project?.needleType ?? null, needleSize: project?.needleSize ?? null, threadColor: project?.threadColor ?? null,
    tools: project?.tools ?? [],
    machineSettings: project?.machineSettings ?? [],
  };
}

function SewingProjectFormPage({ projectId }: { projectId?: string }) {
  const existing = useGetSewingProject(projectId ?? '', { query: { enabled: Boolean(projectId), queryKey: getGetSewingProjectQueryKey(projectId ?? '') } });
  if (projectId && existing.isLoading) return <PortalLayout active="sewingProjects"><LoadingScreen label="Finding this project…"/></PortalLayout>;
  if (projectId && (existing.isError || !existing.data)) return <PortalLayout active="sewingProjects"><QueryProblem retry={() => existing.refetch()} message="We couldn’t find this project."/></PortalLayout>;
  return <SewingProjectForm project={existing.data} key={existing.data?.id ?? 'new'}/>;
}

function SewingProjectForm({ project }: { project?: SewingProject }) {
  const client = useQueryClient();
  const [, setLocation] = useLocation();
  const create = useCreateSewingProject();
  const update = useUpdateSewingProject();
  const [draft, setDraft] = useState<SewingDraft>(() => draftFromSewingProject(project));
  const [pickingPattern, setPickingPattern] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (change: Partial<SewingDraft>) => setDraft((current) => ({ ...current, ...change }));
  const saving = create.isPending || update.isPending;
  const back = project ? `/sewing/projects/${project.id}` : '/sewing/projects';

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!draft.title.trim()) nextErrors.title = 'Give your project a name.';
    const fabrics = draft.fabrics.map((item) => ({ stashFabricId: item.fabric.id, amountUsed: sizeForApi(item.amountUsed) }));
    if (fabrics.some((item) => item.amountUsed === 'invalid')) nextErrors.fabrics = 'Enter amounts between 0 and 999.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const data = {
      title: draft.title.trim(), status: draft.status, ...patternForApi(draft.pattern),
      sizeMade: draft.sizeMade || null, fitChanges: draft.fitChanges || null, notes: draft.notes || null,
      fabrics: fabrics as Array<{ stashFabricId: string; amountUsed: number | null }>,
      needleType: draft.needleType, needleSize: draft.needleSize, threadColor: draft.threadColor,
      toolIds: draft.tools.map((tool) => tool.id),
      machineSettings: draft.machineSettings,
    };
    const finishing = draft.status === 'completed' && project?.status !== 'completed';
    const options = {
      onSuccess: (saved: SewingProject) => {
        void client.invalidateQueries({ queryKey: getGetSewingProjectsQueryKey() });
        void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
        refreshPaths(client, '/api/sewing-patterns');
        client.setQueryData(getGetSewingProjectQueryKey(saved.id), saved);
        setLocation(`/sewing/projects/${saved.id}${finishing ? '?finished=1' : ''}`);
      },
      onError: (error: unknown) => setErrors({ save: (error as { data?: { error?: string } })?.data?.error ?? 'We couldn’t save this project just now. Please try again.' }),
    };
    if (project) update.mutate({ sewingProjectId: project.id, data }, options);
    else create.mutate({ data }, options);
  };

  return <PortalLayout active="sewingProjects">
    <Link href={back} className="back-link" data-testid="link-back-sewing"><ArrowLeft size={16}/> {project ? 'Back to project' : 'Back to projects'}</Link>
    <PageHeading title={project ? 'Edit project' : 'New project'}/>
    <form className="project-form loom-card sewing-form" onSubmit={save} noValidate>
      <div className="form-grid">
        <div className="field-block field-wide"><label htmlFor="sewing-title">Project name <b>*</b></label><input id="sewing-title" maxLength={160} placeholder="e.g. Linen summer dress" value={draft.title} onChange={(event) => { set({ title: event.target.value }); setErrors(({ title: _title, ...rest }) => rest); }} data-testid="input-sewing-title"/>{errors.title && <span className="field-error">{errors.title}</span>}</div>
        <div className="field-block field-wide">{(draft.pattern || pickingPattern) && <label>Pattern</label>}
          {draft.pattern
            ? <ChosenPatternRow chosen={draft.pattern} onRemove={() => set({ pattern: null })}/>
            : pickingPattern
              ? <SewingPatternPicker onPick={(pattern) => { set({ pattern }); setPickingPattern(false); }} onClose={() => setPickingPattern(false)}/>
              : <div className="tap-rows"><div className="tap-row"><button type="button" className="tap-row-trigger" onClick={() => setPickingPattern(true)} data-testid="row-sewing-pattern"><b>Pattern</b><span className="tap-row-add">Choose <ChevronRight size={15}/></span></button></div></div>}
        </div>
        <div className="field-block"><label htmlFor="sewing-size">Size made</label><input id="sewing-size" maxLength={60} placeholder="e.g. 12 or M" value={draft.sizeMade} onChange={(event) => set({ sizeMade: event.target.value })} data-testid="input-sewing-size"/></div>
        <div className="field-block"><label htmlFor="sewing-status">Status</label><select id="sewing-status" value={draft.status} onChange={(event) => set({ status: event.target.value as ProjectStatus })} data-testid="select-sewing-status"><option value="planning">Planning</option><option value="in_progress">In progress</option><option value="paused">On pause</option><option value="completed">Finished</option></select></div>
        <div className="field-block field-wide"><label htmlFor="sewing-fit">Fit changes</label><textarea id="sewing-fit" rows={3} maxLength={2000} placeholder="e.g. Lengthened the bodice 2 cm, took in the waist" value={draft.fitChanges} onChange={(event) => set({ fitChanges: event.target.value })} data-testid="input-sewing-fit"/></div>
        <div className="field-block field-wide"><label htmlFor="sewing-notes">Notes</label><textarea id="sewing-notes" rows={3} maxLength={2000} placeholder="Optional" value={draft.notes} onChange={(event) => set({ notes: event.target.value })} data-testid="input-sewing-notes"/></div>
      </div>
      <fieldset className="sewing-fabric-field">
        <legend>Supplies</legend>
        <SuppliesField fabrics={draft.fabrics} tools={draft.tools} onFabrics={(fabrics) => set({ fabrics })} onTools={(tools) => set({ tools })} error={errors.fabrics} onAmountTyped={() => setErrors(({ fabrics: _fabrics, ...rest }) => rest)}/>
      </fieldset>
      <fieldset className="sewing-fabric-field">
        <legend>Needle and thread</legend>
        <div className="tap-rows">
          <TapWheelRow label="Needle" shown={needleLabel(draft)} testId="row-sewing-needle"
            wheels={[
              { label: 'Needle type', items: machineNeedleTypes.map((item) => item.label), index: Math.max(0, machineNeedleTypes.findIndex((item) => item.value === draft.needleType)) },
              { label: 'Needle size', items: machineNeedleSizes, index: Math.max(0, machineNeedleSizes.indexOf(draft.needleSize ?? '80/12')) },
            ]}
            onDone={([type, size]) => set({ needleType: machineNeedleTypes[type!]!.value, needleSize: machineNeedleSizes[size!]! })}
            onClear={() => set({ needleType: null, needleSize: null })}/>
          <TapWheelRow label="Thread color" shown={draft.threadColor && <><ColorDot color={draft.threadColor} noun="thread"/>{labelFor(generalColors, draft.threadColor)}</>} testId="row-sewing-thread"
            wheels={[{ label: 'Thread color', items: generalColors.map((item) => item.label), index: Math.max(0, generalColors.findIndex((item) => item.value === draft.threadColor)) }]}
            onDone={([color]) => set({ threadColor: generalColors[color!]!.value })}
            onClear={() => set({ threadColor: null })}/>
        </div>
      </fieldset>
      <fieldset className="sewing-fabric-field">
        <legend>Special machine settings</legend>
        <MachineSettingsField settings={draft.machineSettings} onChange={(machineSettings) => set({ machineSettings })}/>
      </fieldset>
      {errors.save && <p className="mutation-error" role="alert">{errors.save}</p>}
      <div className="form-actions"><Link href={back} className="button button-quiet">Cancel</Link><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-sewing-project">{saving ? 'Saving…' : project ? 'Save changes' : 'Start project'}{!saving && <ArrowRight size={16}/>}</button></div>
    </form>
  </PortalLayout>;
}

// After a project is finished, offers to take the fabric it used off the stash.
// What's still in the stash: a blank amount left means all of it.
function fabricLeft(fabric: Pick<StashFabric, 'amount' | 'amountLeft'>): number | null {
  return fabric.amountLeft ?? fabric.amount;
}

function FabricLeftPrompt({ project, onDone }: { project: SewingProject; onDone: () => void }) {
  const client = useQueryClient();
  const updateFabric = useUpdateStashFabric();
  const [saving, setSaving] = useState(false);
  // Fabric this project used the last of gets a gentle offer to archive it.
  const [finished, setFinished] = useState<StashFabric[] | null>(null);
  const changes = project.fabrics.filter((item) => item.amountUsed !== null && fabricLeft(item.fabric) !== null && !item.fabric.archivedAt);
  if (finished) {
    if (!finished.length) return null;
    return <div className="fabric-left-nudges">{finished.map((fabric) => <UsedUpNudge key={fabric.id} item={fabric} kind={fabricArchive} onDone={() => {
      const rest = finished.filter((item) => item.id !== fabric.id);
      setFinished(rest);
      if (!rest.length) onDone();
    }}/>)}</div>;
  }
  if (!changes.length) return null;
  const apply = async () => {
    setSaving(true);
    try {
      const saved = await Promise.all(changes.map((item) => updateFabric.mutateAsync({ fabricId: item.stashFabricId, data: { amountLeft: amountLeft(fabricLeft(item.fabric)!, item.amountUsed!) } })));
      void client.invalidateQueries({ queryKey: getGetStashFabricsQueryKey() });
      void client.invalidateQueries({ queryKey: getGetSewingProjectQueryKey(project.id) });
      void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
      const usedUp = saved.filter((fabric) => fabricUsedUp(fabric));
      if (usedUp.length) setFinished(usedUp);
      else onDone();
    } finally {
      setSaving(false);
    }
  };
  return <div className="confirm-banner fabric-left-prompt" data-testid="prompt-fabric-left">
    <div><b>Take the fabric you used off what’s left?</b>
      <ul>{changes.map((item) => <li key={item.stashFabricId}>{fabricName(item.fabric)}: {fabricAmount(fabricLeft(item.fabric), item.fabric.unit)} left → {fabricAmount(amountLeft(fabricLeft(item.fabric)!, item.amountUsed!), item.fabric.unit)}</li>)}</ul>
      {updateFabric.isError && <span className="field-error">We couldn’t update your stash just now. Please try again.</span>}
    </div>
    <button className="button button-quiet" onClick={onDone} data-testid="button-keep-stash">Not now</button>
    <button className="button button-primary" onClick={() => void apply()} disabled={saving} data-testid="button-update-stash">{saving ? 'Updating…' : 'Update stash'}</button>
  </div>;
}

function SewingProjectDetailPage({ projectId }: { projectId: string }) {
  const client = useQueryClient();
  const currency = useCrafts().data?.currency ?? 'USD';
  const [, setLocation] = useLocation();
  const justFinished = new URLSearchParams(useSearch()).get('finished') === '1';
  const query = useGetSewingProject(projectId, { query: { queryKey: getGetSewingProjectQueryKey(projectId) } });
  const update = useUpdateSewingProject();
  const remove = useDeleteSewingProject();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [finishUp, closeFinishUp] = useFinishUp(query.data?.status, justFinished);
  const saveTotals = (data: ProjectTotals) => setSewingProjectTotals(projectId, data).then((saved) => {
    client.setQueryData<SewingProject>(getGetSewingProjectQueryKey(projectId), (old) => (old ? { ...old, totalSpendCents: saved.totalSpendCents ?? null, hoursSpent: saved.hoursSpent ?? null } : old));
  });
  if (query.isLoading) return <PortalLayout active="sewingProjects"><LoadingScreen label="Finding this project…"/></PortalLayout>;
  if (query.isError || !query.data) return <PortalLayout active="sewingProjects"><QueryProblem retry={() => query.refetch()} message="We couldn’t find this project."/></PortalLayout>;
  const project = query.data;
  const refresh = (saved: SewingProject) => {
    client.setQueryData(getGetSewingProjectQueryKey(saved.id), saved);
    void client.invalidateQueries({ queryKey: getGetSewingProjectsQueryKey() });
    void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
  };
  const change = (data: { stage?: SewingStage; status?: ProjectStatus }, after?: () => void) =>
    update.mutate({ sewingProjectId: project.id, data }, { onSuccess: (saved) => { refresh(saved); after?.(); } });
  const pickStage = (stage: SewingStage) => change(stageChange(project, stage));
  const finish = () => change({ status: 'completed' }, () => setLocation(`/sewing/projects/${project.id}?finished=1`, { replace: true }));
  const deleteProject = () => remove.mutate({ sewingProjectId: project.id }, {
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: getGetSewingProjectsQueryKey() });
      void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
      setLocation('/sewing/projects');
    },
  });
  const current = stageIndex(project.stage);
  const refreshAll = () => {
    void client.invalidateQueries({ queryKey: getGetSewingProjectQueryKey(project.id) });
    void client.invalidateQueries({ queryKey: getGetSewingProjectsQueryKey() });
    void client.invalidateQueries({ queryKey: getGetSewingOverviewQueryKey() });
  };
  const pickCardFabric = (fabricId: string | null) => setSewingProjectCardPhoto(project.id, { cardPhotoEntryId: null, cardPhotoFabricId: fabricId }).then(refreshAll);
  return <PortalLayout active="sewingProjects">
    <Link href="/sewing/projects" className="back-link" data-testid="link-back-sewing-projects"><ArrowLeft size={16}/> Back to projects</Link>
    <div className="detail-heading">
      <div className="detail-heading-copy">
        <h1 className="page-title serif">{project.title}</h1>
        <div className="detail-actions">
          <Link href={`/sewing/projects/${project.id}/edit`} className="text-action" data-testid="link-edit-sewing-project">Edit</Link>
          <button className="text-action text-action-danger" aria-label="Delete project" onClick={() => setConfirmDelete(true)} data-testid="button-delete-sewing-project">Delete</button>
        </div>
      </div>
      <PinnedSwatch tilt={2} pin={3} className="detail-pinned"><SewingCardArt project={project} pinned/></PinnedSwatch>
    </div>
    {confirmDelete && <div className="confirm-banner"><div><b>Delete this project?</b><span>Your fabric stays in your stash.</span></div><button className="button button-quiet" onClick={() => setConfirmDelete(false)}>Cancel</button><button className="button button-danger" onClick={deleteProject} disabled={remove.isPending} data-testid="button-confirm-delete-sewing-project">{remove.isPending ? 'Deleting…' : 'Delete project'}</button></div>}
    {finishUp && <FinishUpPrompt hours={project.hoursSpent} cents={project.totalSpendCents} currency={currency} onSaveHours={(hours) => saveTotals({ hoursSpent: hours })} onSaveSpend={(cents) => saveTotals({ totalSpendCents: cents })} onDone={closeFinishUp}/>}
    {justFinished && project.status === 'completed' && <FabricLeftPrompt project={project} onDone={() => setLocation(`/sewing/projects/${project.id}`, { replace: true })}/>}
    <section className="sewing-detail loom-card">
      <div className="sewing-detail-status"><StatusPill status={project.status}/>{project.completedAt && <span className="updated-label">Finished {formatWheelDate(project.completedAt, 'day')}</span>}</div>
      <div className="stage-picker" role="group" aria-label="Stage">
        {sewingStages.map((item, index) => {
          const done = project.status === 'completed' || index < current;
          const isCurrent = project.status !== 'completed' && project.status !== 'planning' && index === current;
          return <button key={item.value} type="button" className={`stage-pick${done ? ' done' : ''}${isCurrent ? ' current' : ''}`} aria-pressed={isCurrent} title={isCurrent ? `Uncheck ${item.label}` : undefined} onClick={() => pickStage(item.value)} disabled={update.isPending || project.status === 'completed'} data-testid={`button-stage-${item.value}`}>
            <i>{done ? <Check size={13}/> : index + 1}</i><span>{item.label}</span>
          </button>;
        })}
      </div>
      <div className="sewing-detail-actions">
        {project.status === 'completed'
          ? <button className="button button-outline" onClick={() => change({ status: 'in_progress' })} disabled={update.isPending} data-testid="button-reopen-sewing-project">Reopen project</button>
          : <button className="button button-primary" onClick={finish} disabled={update.isPending} data-testid="button-finish-sewing-project"><Check size={16}/> Mark finished</button>}
        {update.isError && <span className="field-error">We couldn’t save that just now. Please try again.</span>}
      </div>
      <dl className="sewing-facts">
        {project.patternName && <div><dt>Pattern</dt><dd>{project.patternId ? <Link href={`/sewing/patterns/${project.patternId}`} data-testid="link-sewing-pattern">{project.patternName}</Link> : project.patternName}</dd></div>}
        {project.patternDesigner && <div><dt>Designer</dt><dd>{project.patternDesigner}</dd></div>}
        {project.sizeMade && <div><dt>Size made</dt><dd>{project.sizeMade}</dd></div>}
        {needleLabel(project) && <div><dt>Needle</dt><dd>{needleLabel(project)}</dd></div>}
        {project.threadColor && <div><dt>Thread color</dt><dd className="sewing-thread"><ColorDot color={project.threadColor} noun="thread"/>{labelFor(generalColors, project.threadColor)}</dd></div>}
        {project.status === 'completed' && <HoursRow hours={project.hoursSpent} onSave={(hours) => saveTotals({ hoursSpent: hours })}/>}
        <SpendRow cents={project.totalSpendCents} currency={currency} onSave={(cents) => saveTotals({ totalSpendCents: cents })}/>
      </dl>
      {project.machineSettings.length > 0 && <div className="machine-settings" data-testid="sewing-machine-settings"><h2>Special machine settings</h2>
        <ul>{project.machineSettings.map((setting, index) => <li key={index}><b>{setting.name || 'Special machine settings'}</b>{machineSettingSummary(setting) && <small>{machineSettingSummary(setting)}</small>}{setting.notes && <small>{setting.notes}</small>}</li>)}</ul>
      </div>}
      {project.fitChanges && <div className="sewing-text"><h2>Fit changes</h2><p>{project.fitChanges}</p></div>}
      {project.notes && <div className="sewing-text"><h2>Notes</h2><p>{project.notes}</p></div>}
    </section>
    <SewingJournal project={project} onChanged={refreshAll} renderBar={(addNote) => <FloatingBar label={<>{project.title} · {project.status === 'completed' ? 'Finished' : labelFor(sewingStages, project.stage)}</>}>
      {project.status !== 'completed' && (current < sewingStages.length - 1
        ? <button type="button" className="floating-bar-link" onClick={() => pickStage(sewingStages[current + 1]!.value)} disabled={update.isPending} data-testid="button-bar-next-stage">{labelFor(sewingStages, project.stage)} done</button>
        : <button type="button" className="floating-bar-link" onClick={finish} disabled={update.isPending} data-testid="button-bar-finish">Mark finished</button>)}
      <button type="button" className="button button-primary button-small" onClick={addNote} data-testid="button-bar-add-sewing-note">Add a note</button>
    </FloatingBar>}/>
    <section className="sewing-detail-fabric" data-testid="sewing-detail-supplies">
      <div className="section-heading"><div><h2 className="serif">Supplies</h2></div></div>
      <SuppliesList fabrics={project.fabrics} tools={project.tools} projectId={project.id} cardFabricId={project.cardPhotoFabricId} onCardFabric={pickCardFabric}/>
    </section>
  </PortalLayout>;
}

function ToolRow({ tool }: { tool: SewingTool }) {
  return <Link href={`/sewing/tools/${tool.id}`} className="tool-row lift" data-testid={`card-tool-${tool.id}`}>
    <ToolThumb tool={tool}/>
    <span className="tool-row-body"><b>{tool.name}</b><small>{toolDetails(tool)}</small></span>
    {tool.quantity !== null && <span className="tool-quantity" aria-label={`Quantity ${tool.quantity}`}>× {tool.quantity}</span>}
  </Link>;
}

function SewingToolsPage() {
  const [search, setSearch] = useState('');
  const [, setLocation] = useLocation();
  const urlSection = new URLSearchParams(useSearch()).get('section') ?? '';
  const section = toolSections.find((item) => item.value === urlSection)?.value;
  const setSection = (value?: SewingToolSection) => setLocation(value ? `/sewing/tools?section=${value}` : '/sewing/tools', { replace: true });
  const [archived, setArchived] = useState(false);
  const params = { ...(search.trim() ? { search: search.trim() } : {}), ...(archived ? { archived: true } : {}) };
  const query = useGetSewingTools(params, { query: { queryKey: getGetSewingToolsQueryKey(params) } });
  // Only notions go in the Archive.
  const shown = toolSections.filter((item) => (!section || item.value === section) && (!archived || item.value === 'notions'));
  return <PortalLayout active="tools">
    <PageHeading title="Tools" action={<Link href={`/sewing/tools/new${section ? `?section=${section}` : ''}`} className="button button-primary" data-testid="link-add-tool"><Plus size={17}/> Add tool</Link>}/>
    <div className="catalog-tools">
      <label className="search-box"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, size, color or brand…" aria-label="Search your tools" data-testid="input-search-tools"/>{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/></button>}</label>
      <div className="segmented tool-section-filter" role="radiogroup" aria-label="Show">
        {[{ value: undefined, label: 'All' }, ...toolSections].map((item) => <button key={item.label} type="button" role="radio" aria-checked={section === item.value} className={section === item.value ? 'selected' : ''} onClick={() => setSection(item.value)} data-testid={`button-tool-section-${item.value ?? 'all'}`}>{item.label}</button>)}
      </div>
      <button type="button" className={`starred-filter${archived ? ' is-active' : ''}`} aria-pressed={archived} onClick={() => setArchived(!archived)} data-testid="button-archive-filter"><Archive size={14}/> Archive</button>
    </div>
    {query.isLoading ? <div className="tool-list">{[0, 1, 2].map((item) => <div className="card-skeleton tool-skeleton" key={item}/>)}</div>
      : query.isError ? <QueryProblem retry={() => query.refetch()}/>
      : search && !query.data?.length ? <div className="no-results"><Search size={23}/><h3>No tools match</h3><p>Try a different search.</p><button className="button button-outline" onClick={() => setSearch('')}>Clear search</button></div>
      : shown.map((item) => {
        const tools = (query.data ?? []).filter((tool) => tool.section === item.value);
        if (search && !tools.length) return null;
        return <section className="tool-section" key={item.value} data-testid={`section-tools-${item.value}`}>
          <h2>{item.label} <span>{tools.length}</span></h2>
          {tools.length ? <div className="tool-list">{tools.map((tool) => <ToolRow key={tool.id} tool={tool}/>)}</div>
            : archived ? <p className="tool-empty">Nothing in your Archive. Notions you’ve used up can be moved here.</p>
            : <p className="tool-empty">No {item.label.toLowerCase()} yet. <Link href={`/sewing/tools/new?section=${item.value}`} data-testid={`link-add-first-${item.value}`}>Add {item.value === 'kit' ? 'kit' : 'a notion'}</Link></p>}
        </section>;
      })}
  </PortalLayout>;
}

type ToolDraft = {
  section: SewingToolSection; category: SewingToolCategory | ''; name: string; quantity: string;
  size: string; color: string; brand: string; notes: string;
};

function SewingToolFormPage({ toolId }: { toolId?: string }) {
  const existing = useGetSewingTool(toolId ?? '', { query: { enabled: Boolean(toolId), queryKey: getGetSewingToolQueryKey(toolId ?? '') } });
  if (toolId && existing.isLoading) return <PortalLayout active="tools"><LoadingScreen label="Finding this tool…"/></PortalLayout>;
  if (toolId && (existing.isError || !existing.data)) return <PortalLayout active="tools"><QueryProblem retry={() => existing.refetch()} message="We couldn’t find this tool."/></PortalLayout>;
  return <SewingToolForm tool={existing.data} key={existing.data?.id ?? 'new'}/>;
}

// The photo is the saved one, a new file waiting to upload, or none.
type ToolPhoto = { kind: 'kept' } | { kind: 'new'; file: File; preview: string } | null;

function SewingToolForm({ tool }: { tool?: SewingTool }) {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const create = useCreateSewingTool();
  const update = useUpdateSewingTool();
  const remove = useDeleteSewingTool();
  const urlSection = new URLSearchParams(useSearch()).get('section');
  const [draft, setDraft] = useState<ToolDraft>(() => ({
    section: tool?.section ?? (urlSection === 'kit' ? 'kit' : 'notions'), category: tool?.category ?? '', name: tool?.name ?? '',
    quantity: tool?.quantity === null || !tool ? '' : String(tool.quantity), size: tool?.size ?? '', color: tool?.color ?? '',
    brand: tool?.brand ?? '', notes: tool?.notes ?? '',
  }));
  const [photo, setPhoto] = useState<ToolPhoto>(tool?.hasPhoto ? { kind: 'kept' } : null);
  const [errors, setErrors] = useState<Partial<Record<'photo' | 'category' | 'name' | 'quantity' | 'save', string>>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (change: Partial<ToolDraft>) => setDraft((current) => ({ ...current, ...change }));
  const example = draft.category ? categoryFor(draft.category).example : draft.section === 'kit' ? 'Overlocker' : 'Invisible zip';

  useEffect(() => () => { if (photo?.kind === 'new') URL.revokeObjectURL(photo.preview); }, [photo]);

  const choosePhoto = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setErrors((current) => ({ ...current, photo: 'Choose a JPEG, PNG, or WebP photo up to 10 MB.' }));
      return;
    }
    setErrors(({ photo: _photo, ...rest }) => rest);
    setPhoto({ kind: 'new', file, preview: URL.createObjectURL(file) });
  };

  const [archiveOffer, setArchiveOffer] = useState<SewingTool | null>(null);
  const [brandOffer, setBrandOffer] = useState<{ from: string; to: string; count: number } | null>(null);
  const [renaming, setRenaming] = useState(false);
  const leave = () => setLocation(`/sewing/tools?section=${draft.section}`);
  const done = async (saved?: SewingTool | void) => {
    if (saved) showSaved(client, { list: getGetSewingToolsQueryKey(), item: getGetSewingToolQueryKey(saved.id) }, saved, { insert: !saved.archivedAt });
    else if (tool) showRemoved(client, getGetSewingToolsQueryKey(), tool.id);
    void client.invalidateQueries({ queryKey: getGetMyCraftsQueryKey() });
    refreshPaths(client, '/api/sewing-projects');
    // After a brand is renamed, offer to rename it on the maker's other tools.
    let offer: typeof brandOffer = null;
    if (tool?.brand && saved?.brand && tool.brand !== saved.brand) {
      const others = await getSewingTools().catch(() => [] as SewingTool[]);
      const count = others.filter((item) => item.id !== saved.id && item.brand && nameKey(item.brand) === nameKey(tool.brand!) && item.brand !== saved.brand).length;
      if (count) offer = { from: tool.brand, to: saved.brand, count };
    }
    // Offer the Archive when this edit used the last of a notion.
    const finished = tool && saved && !saved.archivedAt && toolUsedUp(saved) && !toolUsedUp(tool) ? saved : null;
    if (offer || finished) { setBrandOffer(offer); setArchiveOffer(finished); return; }
    leave();
  };
  const answerBrand = async (rename: boolean) => {
    if (rename && brandOffer) {
      setRenaming(true);
      try { await renameSewingToolBrands({ from: brandOffer.from, to: brandOffer.to }); } catch { setRenaming(false); setErrors({ save: 'We couldn’t rename the other tools just now. Please try again.' }); return; }
      void client.invalidateQueries({ queryKey: getGetSewingToolsQueryKey() });
      refreshPaths(client, '/api/sewing-tools/', '/api/sewing-projects');
    }
    setRenaming(false);
    setBrandOffer(null);
    if (!archiveOffer) leave();
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (!draft.category) nextErrors.category = 'Choose what kind of tool this is.';
    if (!draft.name.trim()) nextErrors.name = 'Give it a name.';
    const quantity = quantityForApi(draft.quantity);
    if (quantity === 'invalid') nextErrors.quantity = 'Enter a whole number, like 3.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !draft.category || quantity === 'invalid') return;

    setSaving(true);
    let photoPath: string | null | undefined = photo?.kind === 'kept' || (!photo && !tool?.hasPhoto) ? undefined : null;
    if (photo?.kind === 'new') {
      try {
        const contentType = photo.file.type as 'image/jpeg' | 'image/png' | 'image/webp';
        const upload = await requestSewingToolPhotoUpload({ name: photo.file.name || 'tool-photo', size: photo.file.size, contentType });
        const uploaded = await fetch(upload.uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: photo.file });
        if (!uploaded.ok) throw new Error('The photo upload did not finish.');
        photoPath = upload.photoPath;
      } catch {
        setErrors({ photo: 'We couldn’t upload that photo. Please try again.' });
        setSaving(false);
        return;
      }
    }
    const data = {
      section: draft.section, category: draft.category, name: draft.name.trim(), quantity,
      size: draft.size.trim() || null, color: draft.section === 'notions' ? draft.color.trim() || null : null,
      brand: draft.brand.trim() || null, notes: draft.notes.trim() || null,
      ...(photoPath !== undefined ? { photoPath } : {}),
    };
    const options = {
      onSuccess: done,
      onError: (error: unknown) => setErrors({ save: (error as { data?: { error?: string } })?.data?.error ?? 'We couldn’t save this tool just now. Please try again.' }),
      onSettled: () => setSaving(false),
    };
    if (tool) update.mutate({ sewingToolId: tool.id, data }, options);
    else create.mutate({ data }, options);
  };

  const deleteTool = () => tool && remove.mutate({ sewingToolId: tool.id }, { onSuccess: () => done() });
  const photoSrc = photo?.kind === 'new' ? photo.preview : photo?.kind === 'kept' && tool ? toolPhotoUrl(tool) : '';

  return <PortalLayout active="tools">
    <Link href={`/sewing/tools?section=${draft.section}`} className="back-link" data-testid="link-back-tools"><ArrowLeft size={16}/> Back to tools</Link>
    <PageHeading title={tool ? tool.name : 'Add a tool'} action={tool ? <button className="icon-button danger-icon" aria-label="Delete tool" title="Delete tool" onClick={() => setConfirmDelete(true)} data-testid="button-delete-tool"><Trash2 size={17}/></button> : undefined}/>
    {confirmDelete && <div className="confirm-banner"><div><b>Remove this tool?</b><span>Its photo will be deleted too.</span></div><button className="button button-quiet" onClick={() => setConfirmDelete(false)}>Cancel</button><button className="button button-danger" onClick={deleteTool} disabled={remove.isPending} data-testid="button-confirm-delete-tool">{remove.isPending ? 'Removing…' : 'Remove tool'}</button></div>}
    {brandOffer && <div className="skein-suggestion loom-card rename-offer" role="status" data-testid="rename-offer">
      <p>You have {brandOffer.count} other {brandOffer.count === 1 ? 'tool' : 'tools'} with the old brand. Rename {brandOffer.from} to {brandOffer.to} on {brandOffer.count === 1 ? 'it' : 'them'} too?</p>
      {errors.save && <p className="mutation-error" role="alert">{errors.save}</p>}
      <div className="skein-suggestion-actions">
        <button type="button" className="button button-quiet button-small" disabled={renaming} onClick={() => void answerBrand(false)} data-testid="button-keep-other-names">Keep them as they are</button>
        <button type="button" className="button button-primary button-small" disabled={renaming} onClick={() => void answerBrand(true)} data-testid="button-rename-others">{renaming ? 'Renaming…' : 'Rename them too'}</button>
      </div>
    </div>}
    {archiveOffer && <UsedUpNudge item={archiveOffer} kind={toolArchive} onDone={() => { setArchiveOffer(null); if (!brandOffer) leave(); }}/>}
    {tool?.archivedAt && !archiveOffer && !brandOffer && <ArchivedNote item={tool} kind={toolArchive} text="This notion is all used up. Bring it back if you have more." onRestored={leave}/>}
    {!archiveOffer && !brandOffer && <form className="project-form loom-card tool-form" onSubmit={save} noValidate>
      <div className="form-grid">
        <div className="field-block"><label id="tool-section-label">Section</label><div className="segmented" role="radiogroup" aria-labelledby="tool-section-label">{toolSections.map((item) => <button key={item.value} type="button" role="radio" aria-checked={draft.section === item.value} className={draft.section === item.value ? 'selected' : ''} onClick={() => set({ section: item.value, category: draft.category === 'other' ? 'other' : '' })} data-testid={`button-tool-form-section-${item.value}`}>{item.label}</button>)}</div></div>
        <ToolTypeWheelField section={draft.section} value={draft.category} onChange={(category) => { set({ category }); setErrors(({ category: _category, ...rest }) => rest); }} error={errors.category}/>
        <div className="field-block field-wide"><label htmlFor="tool-name">Name <b>*</b></label><input id="tool-name" maxLength={80} placeholder={`e.g. ${example}`} value={draft.name} onChange={(event) => { set({ name: event.target.value }); setErrors(({ name: _name, ...rest }) => rest); }} data-testid="input-tool-name"/>{errors.name && <span className="field-error">{errors.name}</span>}</div>
        <div className="field-block"><label htmlFor="tool-quantity">How many</label><input id="tool-quantity" inputMode="numeric" placeholder="Optional" value={draft.quantity} onChange={(event) => { set({ quantity: event.target.value }); setErrors(({ quantity: _quantity, ...rest }) => rest); }} data-testid="input-tool-quantity"/>{errors.quantity && <span className="field-error">{errors.quantity}</span>}</div>
        <div className="field-block"><label htmlFor="tool-size">Size</label><input id="tool-size" maxLength={40} placeholder={draft.section === 'kit' ? 'e.g. 90/14 or 45 mm' : 'e.g. 22 cm or 15 mm'} value={draft.size} onChange={(event) => set({ size: event.target.value })} data-testid="input-tool-size"/></div>
        {draft.section === 'notions' && <div className="field-block"><label htmlFor="tool-color">Color</label><input id="tool-color" maxLength={40} placeholder="e.g. Navy" value={draft.color} onChange={(event) => set({ color: event.target.value })} data-testid="input-tool-color"/></div>}
        <div className="field-block"><label htmlFor="tool-brand">Brand</label><input id="tool-brand" maxLength={80} placeholder="Optional" value={draft.brand} onChange={(event) => set({ brand: event.target.value })} data-testid="input-tool-brand"/></div>
        <div className="field-block field-wide"><label htmlFor="tool-notes">Notes</label><textarea id="tool-notes" rows={3} maxLength={1000} placeholder="Optional" value={draft.notes} onChange={(event) => set({ notes: event.target.value })} data-testid="input-tool-notes"/></div>
        <div className="field-block field-wide">
          <label htmlFor="tool-photo">Photo</label>
          <div className="tool-photo-field">
            <label className={`tool-photo${photoSrc ? ' has-photo' : ''}`} htmlFor="tool-photo">{photoSrc ? <img src={photoSrc} alt="Tool photo"/> : <span><Camera size={20}/>Add a photo</span>}</label>
            {photoSrc && <button type="button" className="button button-quiet" onClick={() => setPhoto(null)} data-testid="button-remove-tool-photo">Remove photo</button>}
          </div>
          <input id="tool-photo" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { choosePhoto(event.target.files); event.target.value = ''; }} data-testid="input-tool-photo"/>
          {errors.photo && <span className="field-error">{errors.photo}</span>}
        </div>
      </div>
      {errors.save && <p className="mutation-error" role="alert">{errors.save}</p>}
      <div className="form-actions"><Link href={`/sewing/tools?section=${draft.section}`} className="button button-quiet">Cancel</Link><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-tool">{saving ? 'Saving…' : tool ? 'Save changes' : 'Add tool'}{!saving && <ArrowRight size={16}/>}</button></div>
    </form>}
  </PortalLayout>;
}

function PatternRow({ pattern }: { pattern: SewingPattern }) {
  return <Link href={`/sewing/patterns/${pattern.id}`} className="tool-row lift" data-testid={`card-pattern-${pattern.id}`}>
    <PatternThumb pattern={pattern}/>
    <span className="tool-row-body"><b>{pattern.name}</b><small>{patternDetails(pattern)}</small></span>
    {pattern.timesMade > 0 && <span className="tool-quantity">{timesMadeLabel(pattern.timesMade)}</span>}
  </Link>;
}

function SewingPatternsPage() {
  const [search, setSearch] = useState('');
  const params = search.trim() ? { search: search.trim() } : {};
  const query = useGetSewingPatterns(params, { query: { queryKey: getGetSewingPatternsQueryKey(params) } });
  return <PortalLayout active="patterns">
    <PageHeading title="Patterns" action={<Link href="/sewing/patterns/new" className="button button-primary" data-testid="link-add-pattern"><Plus size={17}/> Add pattern</Link>}/>
    <div className="catalog-tools">
      <label className="search-box"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, designer or size…" aria-label="Search your patterns" data-testid="input-search-patterns"/>{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/></button>}</label>
    </div>
    {query.isLoading ? <div className="tool-list">{[0, 1, 2].map((item) => <div className="card-skeleton tool-skeleton" key={item}/>)}</div>
      : query.isError ? <QueryProblem retry={() => query.refetch()}/>
      : search && !query.data?.length ? <div className="no-results"><Search size={23}/><h3>No patterns match</h3><p>Try a different search.</p><button className="button button-outline" onClick={() => setSearch('')}>Clear search</button></div>
      : query.data?.length ? <div className="tool-list" data-testid="list-patterns">{query.data.map((pattern) => <PatternRow key={pattern.id} pattern={pattern}/>)}</div>
      : <p className="tool-empty">No patterns yet. <Link href="/sewing/patterns/new" data-testid="link-add-first-pattern">Add a pattern</Link></p>}
  </PortalLayout>;
}

type PatternDraft = { name: string; designer: string; patternType: SewingPatternType | ''; format: SewingPatternFormat | ''; sizes: string; notes: string };

function SewingPatternFormPage({ patternId }: { patternId?: string }) {
  const existing = useGetSewingPattern(patternId ?? '', { query: { enabled: Boolean(patternId), queryKey: getGetSewingPatternQueryKey(patternId ?? '') } });
  if (patternId && existing.isLoading) return <PortalLayout active="patterns"><LoadingScreen label="Finding this pattern…"/></PortalLayout>;
  if (patternId && (existing.isError || !existing.data)) return <PortalLayout active="patterns"><QueryProblem retry={() => existing.refetch()} message="We couldn’t find this pattern."/></PortalLayout>;
  return <SewingPatternForm pattern={existing.data} key={existing.data?.id ?? 'new'}/>;
}

function SewingPatternForm({ pattern }: { pattern?: SewingPattern }) {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const create = useCreateSewingPattern();
  const update = useUpdateSewingPattern();
  const remove = useDeleteSewingPattern();
  const [draft, setDraft] = useState<PatternDraft>(() => ({
    name: pattern?.name ?? '', designer: pattern?.designer ?? '', patternType: pattern?.patternType ?? '', format: pattern?.format ?? '',
    sizes: pattern?.sizes ?? '', notes: pattern?.notes ?? '',
  }));
  const [photo, setPhoto] = useState<ToolPhoto>(pattern?.hasPhoto ? { kind: 'kept' } : null);
  const [errors, setErrors] = useState<Partial<Record<'photo' | 'name' | 'save', string>>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (change: Partial<PatternDraft>) => setDraft((current) => ({ ...current, ...change }));

  useEffect(() => () => { if (photo?.kind === 'new') URL.revokeObjectURL(photo.preview); }, [photo]);

  const choosePhoto = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setErrors((current) => ({ ...current, photo: 'Choose a JPEG, PNG, or WebP photo up to 10 MB.' }));
      return;
    }
    setErrors(({ photo: _photo, ...rest }) => rest);
    setPhoto({ kind: 'new', file, preview: URL.createObjectURL(file) });
  };

  const done = (saved?: SewingPattern | void) => {
    if (saved) showSaved(client, { list: getGetSewingPatternsQueryKey(), item: getGetSewingPatternQueryKey(saved.id) }, saved);
    else if (pattern) showRemoved(client, getGetSewingPatternsQueryKey(), pattern.id);
    refreshPaths(client, '/api/sewing-projects', '/api/sewing-overview');
    setLocation('/sewing/patterns');
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) { setErrors({ name: 'Give it a name.' }); return; }
    setErrors({});
    setSaving(true);
    let photoPath: string | null | undefined = photo?.kind === 'kept' || (!photo && !pattern?.hasPhoto) ? undefined : null;
    if (photo?.kind === 'new') {
      try {
        const contentType = photo.file.type as 'image/jpeg' | 'image/png' | 'image/webp';
        const upload = await requestSewingPatternPhotoUpload({ name: photo.file.name || 'pattern-photo', size: photo.file.size, contentType });
        const uploaded = await fetch(upload.uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: photo.file });
        if (!uploaded.ok) throw new Error('The photo upload did not finish.');
        photoPath = upload.photoPath;
      } catch {
        setErrors({ photo: 'We couldn’t upload that photo. Please try again.' });
        setSaving(false);
        return;
      }
    }
    const data = {
      name: draft.name.trim(), designer: draft.designer.trim() || null, patternType: draft.patternType || null, format: draft.format || null,
      sizes: draft.sizes.trim() || null, notes: draft.notes.trim() || null,
      ...(photoPath !== undefined ? { photoPath } : {}),
    };
    const options = {
      onSuccess: done,
      onError: (error: unknown) => setErrors({ save: (error as { data?: { error?: string } })?.data?.error ?? 'We couldn’t save this pattern just now. Please try again.' }),
      onSettled: () => setSaving(false),
    };
    if (pattern) update.mutate({ sewingPatternId: pattern.id, data }, options);
    else create.mutate({ data }, options);
  };

  const deletePattern = () => pattern && remove.mutate({ sewingPatternId: pattern.id }, { onSuccess: () => done() });
  const photoSrc = photo?.kind === 'new' ? photo.preview : photo?.kind === 'kept' && pattern ? patternPhotoUrl(pattern) : '';

  return <PortalLayout active="patterns">
    <Link href="/sewing/patterns" className="back-link" data-testid="link-back-patterns"><ArrowLeft size={16}/> Back to patterns</Link>
    <PageHeading title={pattern ? pattern.name : 'Add a pattern'} subtitle={pattern?.timesMade ? timesMadeLabel(pattern.timesMade) : undefined} action={pattern ? <button className="icon-button danger-icon" aria-label="Delete pattern" title="Delete pattern" onClick={() => setConfirmDelete(true)} data-testid="button-delete-pattern"><Trash2 size={17}/></button> : undefined}/>
    {confirmDelete && <div className="confirm-banner"><div><b>Remove this pattern?</b><span>Projects that used it will show no pattern.</span></div><button className="button button-quiet" onClick={() => setConfirmDelete(false)}>Cancel</button><button className="button button-danger" onClick={deletePattern} disabled={remove.isPending} data-testid="button-confirm-delete-pattern">{remove.isPending ? 'Removing…' : 'Remove pattern'}</button></div>}
    <form className="project-form loom-card tool-form" onSubmit={save} noValidate>
      <div className="form-grid">
        <div className="field-block field-wide"><label htmlFor="pattern-name">Name <b>*</b></label><input id="pattern-name" maxLength={160} placeholder="e.g. Wrap dress" value={draft.name} onChange={(event) => { set({ name: event.target.value }); setErrors(({ name: _name, ...rest }) => rest); }} data-testid="input-pattern-name"/>{errors.name && <span className="field-error">{errors.name}</span>}</div>
        <div className="field-block field-wide"><label htmlFor="pattern-designer">Designer</label><input id="pattern-designer" maxLength={160} placeholder="Designer or company" value={draft.designer} onChange={(event) => set({ designer: event.target.value })} data-testid="input-pattern-designer"/></div>
        <OptionWheelField id="pattern-type" label="Type" options={patternTypes} value={draft.patternType} onChange={(patternType) => set({ patternType })} icon={Shirt} placeholder="Choose a type" testId="select-pattern-type"/>
        <OptionWheelField id="pattern-format" label="Format" options={patternFormats} value={draft.format} onChange={(format) => set({ format })} icon={FileText} placeholder="Choose a format" testId="select-pattern-format"/>
        <div className="field-block field-wide"><label htmlFor="pattern-sizes">Sizes</label><input id="pattern-sizes" maxLength={80} placeholder="e.g. 6–24 or XS–XL" value={draft.sizes} onChange={(event) => set({ sizes: event.target.value })} data-testid="input-pattern-sizes"/></div>
        <div className="field-block field-wide"><label htmlFor="pattern-notes">Notes</label><textarea id="pattern-notes" rows={3} maxLength={1000} placeholder="Optional" value={draft.notes} onChange={(event) => set({ notes: event.target.value })} data-testid="input-pattern-notes"/></div>
        <div className="field-block field-wide">
          <label htmlFor="pattern-photo">Cover photo</label>
          <div className="tool-photo-field">
            <label className={`tool-photo${photoSrc ? ' has-photo' : ''}`} htmlFor="pattern-photo">{photoSrc ? <img src={photoSrc} alt="Pattern cover"/> : <span><Camera size={20}/>Add a photo</span>}</label>
            {photoSrc && <button type="button" className="button button-quiet" onClick={() => setPhoto(null)} data-testid="button-remove-pattern-photo">Remove photo</button>}
          </div>
          <input id="pattern-photo" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { choosePhoto(event.target.files); event.target.value = ''; }} data-testid="input-pattern-photo"/>
          {errors.photo && <span className="field-error">{errors.photo}</span>}
        </div>
      </div>
      {errors.save && <p className="mutation-error" role="alert">{errors.save}</p>}
      <div className="form-actions"><Link href="/sewing/patterns" className="button button-quiet">Cancel</Link><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-pattern">{saving ? 'Saving…' : pattern ? 'Save changes' : 'Add pattern'}{!saving && <ArrowRight size={16}/>}</button></div>
    </form>
  </PortalLayout>;
}

function YarnToolRow({ tool }: { tool: YarnTool }) {
  const details = yarnToolDetails(tool);
  return <Link href={`/tools/${tool.id}`} className="tool-row lift" data-testid={`card-yarn-tool-${tool.id}`}>
    <YarnToolThumb tool={tool}/>
    <span className="tool-row-body"><b>{yarnToolTitle(tool)}</b>{details && <small>{details}</small>}</span>
    {tool.quantity !== null && <span className="tool-quantity" aria-label={`Quantity ${tool.quantity}`}>× {tool.quantity}</span>}
  </Link>;
}

function YarnToolsPage() {
  const [search, setSearch] = useState('');
  const [, setLocation] = useLocation();
  const urlSection = new URLSearchParams(useSearch()).get('section') ?? '';
  const section = yarnToolSections.find((item) => item.value === urlSection)?.value;
  const setSection = (value?: YarnToolSection) => setLocation(value ? `/tools?section=${value}` : '/tools', { replace: true });
  const params = search.trim() ? { search: search.trim() } : {};
  const query = useGetYarnTools(params, { query: { queryKey: getGetYarnToolsQueryKey(params) } });
  const shown = yarnToolSections.filter((item) => !section || item.value === section);
  return <PortalLayout active="yarnTools">
    <PageHeading title="Tools" action={<Link href={`/tools/new${section ? `?section=${section}` : ''}`} className="button button-primary" data-testid="link-add-yarn-tool"><Plus size={17}/> Add tool</Link>}/>
    <div className="catalog-tools">
      <label className="search-box"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by size, name or brand…" aria-label="Search your tools" data-testid="input-search-yarn-tools"/>{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={15}/></button>}</label>
      <div className="segmented tool-section-filter" role="radiogroup" aria-label="Show">
        {[{ value: undefined, label: 'All' }, ...yarnToolSections].map((item) => <button key={item.label} type="button" role="radio" aria-checked={section === item.value} className={section === item.value ? 'selected' : ''} onClick={() => setSection(item.value)} data-testid={`button-yarn-tool-section-${item.value ?? 'all'}`}>{item.label}</button>)}
      </div>
    </div>
    {query.isLoading ? <div className="tool-list">{[0, 1, 2].map((item) => <div className="card-skeleton tool-skeleton" key={item}/>)}</div>
      : query.isError ? <QueryProblem retry={() => query.refetch()}/>
      : search && !query.data?.length ? <div className="no-results"><Search size={23}/><h3>No tools match</h3><p>Try a different search.</p><button className="button button-outline" onClick={() => setSearch('')}>Clear search</button></div>
      : shown.map((item) => {
        const tools = sortYarnTools((query.data ?? []).filter((tool) => tool.section === item.value));
        if (search && !tools.length) return null;
        return <section className="tool-section" key={item.value} data-testid={`section-yarn-tools-${item.value}`}>
          <h2>{item.label} <span>{tools.length}</span></h2>
          {tools.length ? <div className="tool-list">{tools.map((tool) => <YarnToolRow key={tool.id} tool={tool}/>)}</div>
            : <p className="tool-empty">No {item.label.toLowerCase()} yet. <Link href={`/tools/new?section=${item.value}`} data-testid={`link-add-first-${item.value}`}>Add {item.one}</Link></p>}
        </section>;
      })}
  </PortalLayout>;
}

type YarnToolDraft = {
  section: YarnToolSection; size: string; needleType: KnittingNeedleType | ''; cableLength: string;
  material: YarnToolMaterial | ''; notionType: YarnNotionType | ''; name: string; quantity: string; brand: string; notes: string;
};

function YarnToolFormPage({ toolId }: { toolId?: string }) {
  const existing = useGetYarnTool(toolId ?? '', { query: { enabled: Boolean(toolId), queryKey: getGetYarnToolQueryKey(toolId ?? '') } });
  if (toolId && existing.isLoading) return <PortalLayout active="yarnTools"><LoadingScreen label="Finding this tool…"/></PortalLayout>;
  if (toolId && (existing.isError || !existing.data)) return <PortalLayout active="yarnTools"><QueryProblem retry={() => existing.refetch()} message="We couldn’t find this tool."/></PortalLayout>;
  return <YarnToolForm tool={existing.data} key={existing.data?.id ?? 'new'}/>;
}

const sizeOptions = (sizes: string[]) => sizes.map((size) => ({ value: size, label: size }));
const cableOptions = (Object.values(NeedleCableLength) as string[]).map((length) => ({ value: length, label: length }));

function YarnToolForm({ tool }: { tool?: YarnTool }) {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const create = useCreateYarnTool();
  const update = useUpdateYarnTool();
  const remove = useDeleteYarnTool();
  const urlSection = new URLSearchParams(useSearch()).get('section');
  const [draft, setDraft] = useState<YarnToolDraft>(() => ({
    section: tool?.section ?? yarnToolSections.find((item) => item.value === urlSection)?.value ?? 'hooks',
    size: tool?.size ?? '', needleType: tool?.needleType ?? '', cableLength: tool?.cableLength ?? '',
    material: tool?.material ?? '', notionType: tool?.notionType ?? '', name: tool?.name ?? '',
    quantity: tool?.quantity === null || !tool ? '' : String(tool.quantity), brand: tool?.brand ?? '', notes: tool?.notes ?? '',
  }));
  const [photo, setPhoto] = useState<ToolPhoto>(tool?.hasPhoto ? { kind: 'kept' } : null);
  const [errors, setErrors] = useState<Partial<Record<'photo' | 'size' | 'notionType' | 'quantity' | 'save', string>>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (change: Partial<YarnToolDraft>) => setDraft((current) => ({ ...current, ...change }));
  const clearError = (key: keyof typeof errors) => setErrors(({ [key]: _removed, ...rest }) => rest);
  const isNotion = draft.section === 'notions';
  const title = tool ? yarnToolTitle(tool) : 'Add a tool';

  useEffect(() => () => { if (photo?.kind === 'new') URL.revokeObjectURL(photo.preview); }, [photo]);

  const choosePhoto = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setErrors((current) => ({ ...current, photo: 'Choose a JPEG, PNG, or WebP photo up to 10 MB.' }));
      return;
    }
    clearError('photo');
    setPhoto({ kind: 'new', file, preview: URL.createObjectURL(file) });
  };

  // Hooks and needles use different size lists, so switching clears the size.
  const chooseSection = (section: YarnToolSection) => {
    if (section === draft.section) return;
    set({ section, size: '', needleType: '', cableLength: '' });
    setErrors({});
  };

  const done = (saved?: YarnTool | void) => {
    if (saved) showSaved(client, { list: getGetYarnToolsQueryKey(), item: getGetYarnToolQueryKey(saved.id) }, saved);
    else if (tool) showRemoved(client, getGetYarnToolsQueryKey(), tool.id);
    void client.invalidateQueries({ queryKey: getGetMyCraftsQueryKey() });
    setLocation(`/tools?section=${draft.section}`);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (isNotion && !draft.notionType) nextErrors.notionType = 'Choose what kind of notion this is.';
    if (!isNotion && !draft.size) nextErrors.size = 'Choose a size.';
    const quantity = quantityForApi(draft.quantity);
    if (quantity === 'invalid') nextErrors.quantity = 'Enter a whole number, like 3.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || quantity === 'invalid') return;

    setSaving(true);
    let photoPath: string | null | undefined = photo?.kind === 'kept' || (!photo && !tool?.hasPhoto) ? undefined : null;
    if (photo?.kind === 'new') {
      try {
        const contentType = photo.file.type as 'image/jpeg' | 'image/png' | 'image/webp';
        const upload = await requestYarnToolPhotoUpload({ name: photo.file.name || 'tool-photo', size: photo.file.size, contentType });
        const uploaded = await fetch(upload.uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: photo.file });
        if (!uploaded.ok) throw new Error('The photo upload did not finish.');
        photoPath = upload.photoPath;
      } catch {
        setErrors({ photo: 'We couldn’t upload that photo. Please try again.' });
        setSaving(false);
        return;
      }
    }
    const isNeedle = draft.section === 'needles';
    const data = {
      section: draft.section,
      size: isNotion ? null : draft.size,
      needleType: isNeedle ? draft.needleType || null : null,
      cableLength: isNeedle && needleHasCable(draft.needleType) ? (draft.cableLength as NonNullable<YarnTool['cableLength']>) || null : null,
      material: isNotion ? null : draft.material || null,
      notionType: isNotion ? draft.notionType || null : null,
      name: draft.name.trim() || null, quantity,
      brand: draft.brand.trim() || null, notes: draft.notes.trim() || null,
      ...(photoPath !== undefined ? { photoPath } : {}),
    };
    const options = {
      onSuccess: done,
      onError: (error: unknown) => setErrors({ save: (error as { data?: { error?: string } })?.data?.error ?? 'We couldn’t save this tool just now. Please try again.' }),
      onSettled: () => setSaving(false),
    };
    if (tool) update.mutate({ yarnToolId: tool.id, data }, options);
    else create.mutate({ data }, options);
  };

  const deleteTool = () => tool && remove.mutate({ yarnToolId: tool.id }, { onSuccess: () => done() });
  const photoSrc = photo?.kind === 'new' ? photo.preview : photo?.kind === 'kept' && tool ? yarnToolPhotoUrl(tool) : '';
  const example = isNotion ? notionFor(draft.notionType || null)?.example ?? 'Locking stitch markers' : draft.section === 'hooks' ? 'My favourite hook' : 'Sock set';

  return <PortalLayout active="yarnTools">
    <Link href={`/tools?section=${draft.section}`} className="back-link" data-testid="link-back-yarn-tools"><ArrowLeft size={16}/> Back to tools</Link>
    <PageHeading title={title} action={tool ? <button className="icon-button danger-icon" aria-label="Delete tool" title="Delete tool" onClick={() => setConfirmDelete(true)} data-testid="button-delete-yarn-tool"><Trash2 size={17}/></button> : undefined}/>
    {confirmDelete && <div className="confirm-banner"><div><b>Remove this tool?</b><span>Its photo will be deleted too.</span></div><button className="button button-quiet" onClick={() => setConfirmDelete(false)}>Cancel</button><button className="button button-danger" onClick={deleteTool} disabled={remove.isPending} data-testid="button-confirm-delete-yarn-tool">{remove.isPending ? 'Removing…' : 'Remove tool'}</button></div>}
    <form className="project-form loom-card tool-form" onSubmit={save} noValidate>
      <div className="form-grid">
        <div className="field-block field-wide"><label id="yarn-tool-section-label">Section</label><div className="segmented" role="radiogroup" aria-labelledby="yarn-tool-section-label">{yarnToolSections.map((item) => <button key={item.value} type="button" role="radio" aria-checked={draft.section === item.value} className={draft.section === item.value ? 'selected' : ''} onClick={() => chooseSection(item.value)} data-testid={`button-yarn-tool-form-section-${item.value}`}>{item.label}</button>)}</div></div>
        {isNotion
          ? <OptionWheelField id="yarn-tool-notion-type" label="Type" required options={yarnNotionTypes} value={draft.notionType} onChange={(notionType) => { set({ notionType }); clearError('notionType'); }} icon={notionFor(draft.notionType || null)?.icon ?? Box} placeholder="Choose a type" testId="select-yarn-notion-type" error={errors.notionType}/>
          : <OptionWheelField id="yarn-tool-size" label="Size" required options={sizeOptions(draft.section === 'hooks' ? hookSizes : needleSizes)} value={draft.size} onChange={(size) => { set({ size }); clearError('size'); }} icon={Ruler} placeholder="Choose a size" testId="select-yarn-tool-size" error={errors.size}/>}
        {draft.section === 'needles' && <OptionWheelField id="yarn-tool-needle-type" label="Needle type" options={yarnNeedleTypes} value={draft.needleType} onChange={(needleType) => set({ needleType })} icon={NeedleIcon} placeholder="Choose a type" testId="select-yarn-tool-needle-type"/>}
        {draft.section === 'needles' && needleHasCable(draft.needleType) && <OptionWheelField id="yarn-tool-cable" label="Cable length" options={cableOptions} value={draft.cableLength} onChange={(cableLength) => set({ cableLength })} icon={Ruler} placeholder="Choose a length" testId="select-yarn-tool-cable"/>}
        {!isNotion && <OptionWheelField id="yarn-tool-material" label="Material" options={yarnToolMaterials} value={draft.material} onChange={(material) => set({ material })} icon={Layers3} placeholder="Choose a material" testId="select-yarn-tool-material"/>}
        <div className="field-block"><label htmlFor="yarn-tool-quantity">How many</label><input id="yarn-tool-quantity" inputMode="numeric" placeholder="Optional" value={draft.quantity} onChange={(event) => { set({ quantity: event.target.value }); clearError('quantity'); }} data-testid="input-yarn-tool-quantity"/>{errors.quantity && <span className="field-error">{errors.quantity}</span>}</div>
        <div className="field-block"><label htmlFor="yarn-tool-name">Name</label><input id="yarn-tool-name" maxLength={80} placeholder={`e.g. ${example}`} value={draft.name} onChange={(event) => set({ name: event.target.value })} data-testid="input-yarn-tool-name"/></div>
        <div className="field-block"><label htmlFor="yarn-tool-brand">Brand</label><input id="yarn-tool-brand" maxLength={80} placeholder="Optional" value={draft.brand} onChange={(event) => set({ brand: event.target.value })} data-testid="input-yarn-tool-brand"/></div>
        <div className="field-block field-wide"><label htmlFor="yarn-tool-notes">Notes</label><textarea id="yarn-tool-notes" rows={3} maxLength={1000} placeholder="Optional" value={draft.notes} onChange={(event) => set({ notes: event.target.value })} data-testid="input-yarn-tool-notes"/></div>
        <div className="field-block field-wide">
          <label htmlFor="yarn-tool-photo">Photo</label>
          <div className="tool-photo-field">
            <label className={`tool-photo${photoSrc ? ' has-photo' : ''}`} htmlFor="yarn-tool-photo">{photoSrc ? <img src={photoSrc} alt="Tool photo"/> : <span><Camera size={20}/>Add a photo</span>}</label>
            {photoSrc && <button type="button" className="button button-quiet" onClick={() => setPhoto(null)} data-testid="button-remove-yarn-tool-photo">Remove photo</button>}
          </div>
          <input id="yarn-tool-photo" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { choosePhoto(event.target.files); event.target.value = ''; }} data-testid="input-yarn-tool-photo"/>
          {errors.photo && <span className="field-error">{errors.photo}</span>}
        </div>
      </div>
      {errors.save && <p className="mutation-error" role="alert">{errors.save}</p>}
      <div className="form-actions"><Link href={`/tools?section=${draft.section}`} className="button button-quiet">Cancel</Link><button type="submit" className="button button-primary" disabled={saving} data-testid="button-save-yarn-tool">{saving ? 'Saving…' : tool ? 'Save changes' : 'Add tool'}{!saving && <ArrowRight size={16}/>}</button></div>
    </form>
  </PortalLayout>;
}

function ReviewCard({ review }: { review: CatalogReview }) {
  const client = useQueryClient();
  const resolve = useResolveCatalogReview();
  const [name, setName] = useState(review.suggestedName);
  const [reviewerNote, setReviewerNote] = useState('');
  const [error, setError] = useState('');
  const finish = (action: 'rename' | 'keep') => resolve.mutate(
    { reviewId: review.id, data: { action, ...(action === 'rename' ? { name: name.trim() } : {}), reviewerNote: reviewerNote.trim() || null } },
    {
      onSuccess: () => void client.invalidateQueries({ queryKey: getGetCatalogReviewsQueryKey() }),
      onError: (failure: unknown) => setError((failure as { data?: { error?: string } })?.data?.error ?? 'We couldn’t save that just now. Please try again.'),
    },
  );
  return <article className="review-card loom-card" data-testid={`card-review-${review.id}`}>
    <div className="review-card-top"><b>{catalogFieldLabels[review.field]}</b><span>{review.requesterName ?? 'A maker'} · {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(review.createdAt))}</span></div>
    <p className="review-names"><span>{review.currentName}</span> → <span>{review.suggestedName}</span></p>
    {review.note && <p className="review-note">{review.note}</p>}
    {review.status === 'open' ? <>
      <div className="field-block"><label htmlFor={`review-name-${review.id}`}>Catalog name</label><input id={`review-name-${review.id}`} maxLength={80} value={name} onChange={(event) => { setName(event.target.value); setError(''); }} data-testid={`input-catalog-name-${review.id}`}/></div>
      <div className="field-block"><label htmlFor={`review-reply-${review.id}`}>Reply to the maker (optional)</label><input id={`review-reply-${review.id}`} maxLength={500} value={reviewerNote} onChange={(event) => setReviewerNote(event.target.value)} data-testid={`input-review-reply-${review.id}`}/></div>
      {error && <span className="field-error">{error}</span>}
      <div className="review-actions"><button type="button" className="button button-outline button-small" disabled={resolve.isPending} onClick={() => finish('keep')} data-testid={`button-keep-name-${review.id}`}>Keep as is</button><button type="button" className="button button-primary button-small" disabled={resolve.isPending || !name.trim()} onClick={() => finish('rename')} data-testid={`button-rename-${review.id}`}>Rename</button></div>
    </> : <p className={`review-status ${review.status}`}>{review.status === 'renamed' ? 'Renamed' : 'Kept as is'}{review.reviewerNote ? ` · ${review.reviewerNote}` : ''}</p>}
  </article>;
}

function ReviewsPage() {
  const access = useGetCatalogReviewAccess({ query: { queryKey: getGetCatalogReviewAccessQueryKey() } });
  const query = useGetCatalogReviews({ query: { queryKey: getGetCatalogReviewsQueryKey(), enabled: Boolean(access.data?.reviewer) } });
  if (access.isLoading) return <PortalLayout active="reviews"><LoadingScreen label="Checking reviews…"/></PortalLayout>;
  if (!access.data?.reviewer) return <Redirect to="/stash"/>;
  const open = query.data?.filter((review) => review.status === 'open') ?? [];
  const done = query.data?.filter((review) => review.status !== 'open') ?? [];
  return <PortalLayout active="reviews">
    <PageHeading title="Name reviews"/>
    {query.isLoading ? <LoadingScreen label="Gathering reviews…"/>
      : query.isError ? <QueryProblem retry={() => query.refetch()}/>
      : <>
        {open.length ? <div className="review-grid">{open.map((review) => <ReviewCard key={review.id} review={review}/>)}</div> : <div className="empty-projects"><h3>No reviews waiting</h3></div>}
        {done.length > 0 && <><div className="form-divider"><span>Resolved</span><i/></div><div className="review-grid">{done.map((review) => <ReviewCard key={review.id} review={review}/>)}</div></>}
      </>}
  </PortalLayout>;
}

function AuthCacheRouter() {
  const [, setLocation] = useLocation();
  return <ClerkProvider
    publishableKey={clerkPubKey}
    proxyUrl={clerkProxyUrl}
    appearance={clerkAppearance}
    signInUrl={`${basePath}/sign-in`}
    signUpUrl={`${basePath}/sign-up`}
    localization={{
      signIn: {
        start: { title: 'Sign in', subtitle: '' },
      },
      signUp: {
        start: { title: 'Sign up', subtitle: '' },
      },
    }}
    routerPush={(to) => setLocation(stripBase(to))}
    routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
  >
    <QueryClientProvider client={queryClient}><TooltipProvider><ClerkCacheInvalidator/>
      <Switch>
        <Route path="/" component={HomeRoute}/>
        <Route path="/about" component={AboutPage}/>
        <Route path="/sign-in/*?" component={SignInPage}/>
        <Route path="/sign-up/*?" component={SignUpPage}/>
        <Route path="/dashboard"><PrivateRoute><DashboardPage/></PrivateRoute></Route>
        <Route path="/projects"><PrivateRoute><ProjectsPage/></PrivateRoute></Route>
        <Route path="/projects/new"><PrivateRoute><ProjectFormPage/></PrivateRoute></Route>
        <Route path="/stash"><PrivateRoute><StashPage/></PrivateRoute></Route>
        <Route path="/reviews"><PrivateRoute><ReviewsPage/></PrivateRoute></Route>
        <Route path="/stash/new"><PrivateRoute><StashYarnFormPage/></PrivateRoute></Route>
        <Route path="/tools"><PrivateRoute><YarnToolsPage/></PrivateRoute></Route>
        <Route path="/tools/new"><PrivateRoute><YarnToolFormPage/></PrivateRoute></Route>
        <Route path="/tools/:toolId">{(params) => <PrivateRoute><YarnToolFormPage toolId={params.toolId}/></PrivateRoute>}</Route>
        <Route path="/stash/:yarnId">{(params) => <PrivateRoute><StashYarnFormPage yarnId={params.yarnId}/></PrivateRoute>}</Route>
        <Route path="/projects/:projectId">{(params) => <PrivateRoute><ProjectDetailPage projectId={params.projectId}/></PrivateRoute>}</Route>
        <Route path="/sewing"><PrivateRoute craft="sewing"><SewingOverviewPage/></PrivateRoute></Route>
        <Route path="/sewing/projects"><PrivateRoute craft="sewing"><SewingProjectsPage/></PrivateRoute></Route>
        <Route path="/sewing/projects/new"><PrivateRoute craft="sewing"><SewingProjectFormPage/></PrivateRoute></Route>
        <Route path="/sewing/projects/:projectId/edit">{(params) => <PrivateRoute craft="sewing"><SewingProjectFormPage projectId={params.projectId}/></PrivateRoute>}</Route>
        <Route path="/sewing/projects/:projectId">{(params) => <PrivateRoute craft="sewing"><SewingProjectDetailPage projectId={params.projectId}/></PrivateRoute>}</Route>
        <Route path="/sewing/fabric"><PrivateRoute craft="sewing"><FabricStashPage/></PrivateRoute></Route>
        <Route path="/sewing/fabric/new"><PrivateRoute craft="sewing"><FabricFormPage/></PrivateRoute></Route>
        <Route path="/sewing/patterns"><PrivateRoute craft="sewing"><SewingPatternsPage/></PrivateRoute></Route>
        <Route path="/sewing/patterns/new"><PrivateRoute craft="sewing"><SewingPatternFormPage/></PrivateRoute></Route>
        <Route path="/sewing/patterns/:patternId">{(params) => <PrivateRoute craft="sewing"><SewingPatternFormPage patternId={params.patternId}/></PrivateRoute>}</Route>
        <Route path="/sewing/tools"><PrivateRoute craft="sewing"><SewingToolsPage/></PrivateRoute></Route>
        <Route path="/sewing/tools/new"><PrivateRoute craft="sewing"><SewingToolFormPage/></PrivateRoute></Route>
        <Route path="/sewing/tools/:toolId">{(params) => <PrivateRoute craft="sewing"><SewingToolFormPage toolId={params.toolId}/></PrivateRoute>}</Route>
        <Route path="/sewing/fabric/:fabricId">{(params) => <PrivateRoute craft="sewing"><FabricFormPage fabricId={params.fabricId}/></PrivateRoute>}</Route>
        <Route component={NotFound}/>
      </Switch>
      <Toaster/>
      <SignpostHost/>
    </TooltipProvider></QueryClientProvider>
  </ClerkProvider>;
}

function App() {
  if (!clerkPubKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
  return <WouterRouter base={basePath}><ErrorBoundary><AuthCacheRouter/></ErrorBoundary></WouterRouter>;
}

export default App;
