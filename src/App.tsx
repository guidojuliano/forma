import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AIReport,
  AppTab,
  ChatMessage,
  CheckIn,
  CheckInDraft,
  PhotoAngle,
  UserProfile
} from './types/domain';
import { GOAL_LABELS } from './types/domain';
import { api } from './services/api';
import { AuthScreen } from './components/AuthScreen';
import { WaveHeader } from './components/WaveHeader';
import { BottomNav } from './components/BottomNav';
import { OnboardingFlow } from './components/OnboardingFlow';
import { HomeView } from './components/HomeView';
import { ProgressView } from './components/ProgressView';
import { PhotosView } from './components/PhotosView';
import { CoachView } from './components/CoachView';
import { CheckInSheet } from './components/CheckInSheet';
import { SettingsDrawer } from './components/SettingsDrawer';

const VALID_TABS: AppTab[] = ['home', 'progress', 'photos', 'coach'];

function readTabFromHash(): AppTab {
  const hash = window.location.hash.replace('#', '') as AppTab;
  return VALID_TABS.includes(hash) ? hash : 'home';
}

export default function App() {
  const [authStatus, setAuthStatus] = useState<'loading' | 'unauthenticated' | 'authenticated'>(
    'loading'
  );
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [checkinsAsc, setCheckinsAsc] = useState<CheckIn[]>([]);
  const [reportsDesc, setReportsDesc] = useState<AIReport[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [activeTab, setActiveTab] = useState<AppTab>(readTabFromHash);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [editingCheckIn, setEditingCheckIn] = useState<CheckIn | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadUserData = useCallback(async () => {
    const [checkins, reports, chat] = await Promise.all([
      api.listCheckins(),
      api.listReports(),
      api.listChat()
    ]);
    setCheckinsAsc(checkins);
    setReportsDesc(reports);
    setChatMessages(chat);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const user = await api.me();
        if (!active) return;
        if (!user) {
          setAuthStatus('unauthenticated');
          return;
        }
        setProfile(user);
        await loadUserData();
        if (active) setAuthStatus('authenticated');
      } catch {
        if (active) setAuthStatus('unauthenticated');
      }
    })();
    return () => {
      active = false;
    };
  }, [loadUserData]);

  useEffect(() => {
    const onHashChange = () => setActiveTab(readTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
  }, [activeTab]);

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.replaceState(null, '', `#${tab}`);
    }
  };

  const handleAuthenticated = async (user: UserProfile) => {
    setProfile(user);
    await loadUserData();
    setAuthStatus('authenticated');
  };

  const handleSaveProfile = async (patch: Partial<UserProfile>) => {
    const updated = await api.updateProfile(patch);
    setProfile(updated);
  };

  const handleSaveCheckIn = async (draft: CheckInDraft) => {
    const saved = await api.saveCheckin(draft);
    setCheckinsAsc((prev) => {
      const others = prev.filter((c) => c.id !== saved.id);
      return [...others, saved].sort((a, b) =>
        a.date === b.date ? a.id - b.id : a.date.localeCompare(b.date)
      );
    });
    if (profile && !profile.startWeightKg) {
      setProfile({ ...profile, startWeightKg: saved.weightKg });
    }
  };

  const handleDeleteCheckIn = async (id: number) => {
    await api.deleteCheckin(id);
    setCheckinsAsc((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAnalyzeTrends = async () => {
    const report = await api.analyzeTrends();
    setReportsDesc((prev) => [report, ...prev]);
  };

  const handleAnalyzePhotos = async (
    beforeId: number,
    afterId?: number,
    angle?: PhotoAngle
  ) => {
    const report = await api.analyzePhotos(beforeId, afterId, angle);
    setReportsDesc((prev) => [report, ...prev]);
  };

  const handleSendChatMessage = async (text: string) => {
    const { userMessage, assistantMessage } = await api.sendChat(text);
    setChatMessages((prev) => [...prev, userMessage, assistantMessage]);
  };

  const handleClearChat = async () => {
    await api.clearChat();
    setChatMessages([]);
  };

  const handleClearHistory = async () => {
    await api.clearHistory();
    setCheckinsAsc([]);
    setReportsDesc([]);
    setChatMessages([]);
    if (profile) {
      setProfile({ ...profile, startWeightKg: undefined });
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setSettingsOpen(false);
    setProfile(null);
    setCheckinsAsc([]);
    setReportsDesc([]);
    setChatMessages([]);
    setAuthStatus('unauthenticated');
  };

  const latestCheckIn = checkinsAsc[checkinsAsc.length - 1];

  const latestTrendReport = useMemo(
    () => reportsDesc.find((r) => r.type === 'trend'),
    [reportsDesc]
  );

  const latestPhotoReport = useMemo(
    () => reportsDesc.find((r) => r.type === 'comparison' || r.type === 'photo'),
    [reportsDesc]
  );

  if (authStatus === 'loading') {
    return (
      <div className="app-viewport">
        <div className="app-shell items-center justify-center p-8">
          <div className="skeleton w-36 h-8 mb-4" />
          <div className="skeleton w-full h-40 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthenticated' || !profile) {
    return (
      <div className="app-viewport">
        <div className="app-shell">
          <AuthScreen onAuthenticated={(u) => void handleAuthenticated(u)} />
        </div>
      </div>
    );
  }

  if (!profile.onboardingCompleted) {
    return (
      <div className="app-viewport">
        <div className="app-shell">
          <OnboardingFlow profile={profile} onComplete={handleSaveProfile} />
        </div>
      </div>
    );
  }

  const headerConfig: Record<AppTab, { title?: string; subtitle?: string }> = {
    home: { title: undefined, subtitle: undefined },
    progress: { title: 'Progreso', subtitle: GOAL_LABELS[profile.goal] },
    photos: { title: 'Fotos', subtitle: 'Antes y después' },
    coach: { title: 'Coach', subtitle: 'Acompañamiento personalizado' }
  };

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <WaveHeader
          title={headerConfig[activeTab].title}
          subtitle={headerConfig[activeTab].subtitle}
          userName={profile.name}
          onOpenSettings={() => setSettingsOpen(true)}
          compact={activeTab !== 'home'}
        />

        <main className="flex-1 w-full">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'home' && (
                <HomeView
                  profile={profile}
                  checkinsAsc={checkinsAsc}
                  onOpenNewCheckIn={() => {
                    setEditingCheckIn(null);
                    setCheckInOpen(true);
                  }}
                  onEditCheckIn={(ci) => {
                    setEditingCheckIn(ci);
                    setCheckInOpen(true);
                  }}
                  onNavigateTab={handleSelectTab}
                />
              )}

              {activeTab === 'progress' && (
                <ProgressView
                  profile={profile}
                  checkinsAsc={checkinsAsc}
                  latestTrendReport={latestTrendReport}
                  onAnalyzeTrends={handleAnalyzeTrends}
                  onOpenNewCheckIn={() => {
                    setEditingCheckIn(null);
                    setCheckInOpen(true);
                  }}
                />
              )}

              {activeTab === 'photos' && (
                <PhotosView
                  profile={profile}
                  checkinsAsc={checkinsAsc}
                  latestPhotoReport={latestPhotoReport}
                  onAnalyzePhotos={handleAnalyzePhotos}
                  onOpenNewCheckIn={() => {
                    setEditingCheckIn(null);
                    setCheckInOpen(true);
                  }}
                  onEditCheckIn={(ci) => {
                    setEditingCheckIn(ci);
                    setCheckInOpen(true);
                  }}
                />
              )}

              {activeTab === 'coach' && (
                <CoachView
                  profile={profile}
                  checkinsAsc={checkinsAsc}
                  messages={chatMessages}
                  reports={reportsDesc}
                  onSendMessage={handleSendChatMessage}
                  onClearChat={handleClearChat}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <BottomNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenCheckIn={() => {
            setEditingCheckIn(null);
            setCheckInOpen(true);
          }}
        />

        <CheckInSheet
          open={checkInOpen}
          units={profile.units}
          editingCheckIn={editingCheckIn}
          latestCheckIn={latestCheckIn}
          onClose={() => {
            setCheckInOpen(false);
            setEditingCheckIn(null);
          }}
          onSave={handleSaveCheckIn}
          onDelete={handleDeleteCheckIn}
        />

        <SettingsDrawer
          open={settingsOpen}
          profile={profile}
          onClose={() => setSettingsOpen(false)}
          onSaveProfile={handleSaveProfile}
          onClearHistory={handleClearHistory}
          onLogout={handleLogout}
        />
      </div>
    </div>
  );
}
