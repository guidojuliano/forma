import { motion } from 'motion/react';
import { Camera, Home, Plus, Sparkles, TrendingUp } from 'lucide-react';
import type { AppTab } from '../types/domain';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenCheckIn: () => void;
}

const LEFT_TABS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'progress', label: 'Progreso', icon: TrendingUp }
];

const RIGHT_TABS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'photos', label: 'Fotos', icon: Camera },
  { id: 'coach', label: 'Coach', icon: Sparkles }
];

export function BottomNav({ activeTab, onSelectTab, onOpenCheckIn }: BottomNavProps) {
  const renderItem = (tab: { id: AppTab; label: string; icon: typeof Home }) => {
    const Icon = tab.icon;
    const active = activeTab === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onSelectTab(tab.id)}
        aria-current={active ? 'page' : undefined}
        className="relative flex flex-col items-center justify-center gap-1 min-h-[52px] min-w-[60px] px-2 rounded-2xl cursor-pointer pressable"
        style={{
          color: active ? 'var(--color-accent)' : 'var(--color-muted)',
          backgroundColor: 'transparent',
          border: 0
        }}
      >
        {active && (
          <motion.span
            layoutId="bottom-nav-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-x-1.5 inset-y-1 rounded-2xl pointer-events-none"
            style={{ backgroundColor: 'var(--color-accent-soft)' }}
            aria-hidden="true"
          />
        )}
        <Icon size={21} strokeWidth={active ? 2.3 : 1.9} className="relative" aria-hidden="true" />
        <span
          className="relative font-semibold whitespace-nowrap"
          style={{ fontSize: 'var(--text-xs)', lineHeight: 1.1 }}
        >
          {tab.label}
        </span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px]"
      style={{
        zIndex: 'var(--z-sticky-nav)',
        backgroundColor: 'var(--color-paper-2)',
        borderTop: '1px solid var(--color-rule)',
        paddingBottom: 'calc(var(--safe-bottom) + 6px)',
        paddingTop: '6px'
      }}
    >
      <div className="grid grid-cols-5 items-center px-2">
        {LEFT_TABS.map(renderItem)}

        <div className="flex justify-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.91 }}
            onClick={onOpenCheckIn}
            aria-label="Nuevo registro de peso, medidas y fotos"
            className="-mt-7 flex items-center justify-center w-14 h-14 rounded-full cursor-pointer border-4"
            style={{
              backgroundColor: 'var(--color-accent)',
              color: 'var(--color-accent-ink)',
              borderColor: 'var(--color-paper)',
              boxShadow: '0 8px 20px var(--color-shadow)'
            }}
          >
            <Plus size={28} strokeWidth={2.6} aria-hidden="true" />
          </motion.button>
        </div>

        {RIGHT_TABS.map(renderItem)}
      </div>
    </nav>
  );
}
