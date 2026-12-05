import React from 'react';
import { useLocation } from 'wouter';
import { Clock3, Heart, Images, Mail, Wand2 } from 'lucide-react';
import { useExperience } from '../state/experienceStore';
import { useI18n } from '../shared/i18n/I18nContext';

export const NavigationDock: React.FC = () => {
  const [location, setLocation] = useLocation();
  const { content, entered, colorMode, activeThemeVisual, playSfx } = useExperience();
  const { t } = useI18n();

  if (!entered) return null;

  const isLight = colorMode === 'light';
  const showStudio = content.config.profile.showStudioLink;

  const navItems = [
    { href: '/', label: t.nav.home, Icon: Heart },
    { href: '/timeline', label: t.nav.timeline, Icon: Clock3 },
    { href: '/letters', label: t.nav.letters, Icon: Mail },
    { href: '/gallery', label: t.nav.gallery, Icon: Images },
    ...(showStudio ? [{ href: '/studio', label: t.nav.studio, Icon: Wand2 }] : []),
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(14px,env(safe-area-inset-bottom))]"
    >
      <div
        className={`flex max-w-full items-center gap-1 overflow-x-auto rounded-full border p-1.5 backdrop-blur-xl transition-colors ${
          isLight
            ? 'border-rose-200/90 bg-white/85 shadow-[0_12px_36px_rgba(190,24,93,0.14)]'
            : 'border-white/15 bg-[#0b0718]/78 shadow-[0_12px_40px_rgba(0,0,0,0.55)]'
        }`}
      >
        {navItems.map(({ href, label, Icon }) => {
          const active = href === '/' ? location === '/' : location.startsWith(href);
          return (
            <button
              key={href}
              type="button"
              onClick={() => {
                if (!active) {
                  playSfx('chime');
                  setLocation(href);
                }
              }}
              className={`flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-all sm:px-4 sm:text-sm ${
                active
                  ? 'text-white shadow-[0_0_20px_rgba(244,63,94,0.35)]'
                  : isLight
                    ? 'text-rose-950/70 hover:bg-rose-100/80 hover:text-rose-950'
                    : 'text-rose-100/65 hover:bg-white/10 hover:text-white'
              }`}
              style={
                active
                  ? {
                      background: `linear-gradient(135deg, ${activeThemeVisual.colors.core}, ${activeThemeVisual.colors.shell})`,
                    }
                  : undefined
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
