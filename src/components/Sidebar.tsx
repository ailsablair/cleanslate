import React from 'react';
import {
  AutoGraphIcon,
  BankIcon,
  ChevronRightIcon,
  ClipboardIcon,
  CopyIcon,
  HelpCircleIcon,
  HomeIcon,
  LockIcon,
  MagicWandIcon,
  MailIcon,
  ShapesIcon,
  ShieldCheckeredIcon,
  SparklesIcon,
  TrophyIcon,
  UserCircleIcon,
} from './ui/CleanSlateIcons';
import type { CleanSlateIconComponent } from './ui/CleanSlateIcons';
import { BrandLogo } from './BrandLogo';
import { UserProfile } from '../types';

export type NavTab =
  | 'dashboard'
  | 'monthly-reports'
  | 'discharge-pathway'
  | 'simulator'
  | 'spending-trends'
  | 'bank-accounts'
  | 'receipts'
  | 'categorize'
  | 'user-profile'
  | 'support'
  | 'litbot';

export interface SidebarNavItem {
  id: NavTab;
  label: string;
  mobileLabel?: string;
  icon: CleanSlateIconComponent;
  group: 'estate' | 'records' | 'account';
  badge?: string;
}

export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: HomeIcon, group: 'estate' },
  { id: 'monthly-reports', label: 'Monthly Report(s)', icon: ClipboardIcon, group: 'estate' },
  { id: 'discharge-pathway', label: 'Pathway to Discharge', icon: TrophyIcon, group: 'estate' },
  { id: 'simulator', label: 'Surplus Simulator', icon: SparklesIcon, group: 'estate' },
  { id: 'spending-trends', label: 'Spending Trends', icon: AutoGraphIcon, group: 'estate' },
  { id: 'bank-accounts', label: 'Bank Account(s)', icon: BankIcon, group: 'records' },
  { id: 'receipts', label: 'Docs & Receipts', mobileLabel: 'Docs & Receipts', icon: CopyIcon, group: 'records' },
  { id: 'categorize', label: 'Categorize', icon: ShapesIcon, group: 'records' },
  { id: 'litbot', label: 'LITbot Assistant', icon: MagicWandIcon, group: 'records', badge: 'AI' },
  { id: 'user-profile', label: 'User Profile', icon: UserCircleIcon, group: 'account' },
  { id: 'support', label: 'Support', icon: HelpCircleIcon, group: 'account' },
];

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  profile: UserProfile;
  onOpenEmailLog: () => void;
  onLogout?: () => void;
  onOpenCompliance?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  profile,
  onOpenEmailLog,
  onLogout,
  onOpenCompliance,
}) => {
  const groups: Array<{ key: SidebarNavItem['group']; heading: string }> = [
    { key: 'estate', heading: 'Estate & Reporting' },
    { key: 'records', heading: 'Banking & Docs' },
    { key: 'account', heading: 'Account & Trustee' },
  ];

  return (
    <aside className="hidden lg:flex w-64 xl:w-72 shrink-0 flex-col bg-[#1b1825] text-slate-100 border-r border-white/10 min-h-screen sticky top-0 h-screen select-none">
      {/* Brand Header */}
      <div className="px-6 pt-6 pb-5 border-b border-white/10 space-y-3">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer focus:outline-none"
        >
          <BrandLogo variant="brand-white" className="h-6 w-auto object-contain" />
        </button>
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span>OSB Form 65 Portal</span>
          <span className="px-2 py-0.5 rounded-full bg-[#b6b3ff]/15 text-[#b6b3ff] border border-[#b6b3ff]/30">
            Active Estate
          </span>
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5" aria-label="Main navigation">
        {groups.map((grp) => {
          const items = SIDEBAR_NAV_ITEMS.filter((item) => item.group === grp.key);
          return (
            <div key={grp.key} className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-400/80">
                {grp.heading}
              </div>
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#F9F45D] text-[#1d1a27] border-[1.5px] border-[#010101] shadow-[2px_3px_0px_#010101]'
                        : 'text-slate-200 hover:bg-white/8 hover:text-white border-[1.5px] border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#1d1a27]' : 'text-[#b6b3ff]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && !isActive && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#AEBBFD]/20 text-[#AEBBFD] text-[9px] font-black tracking-wider uppercase shrink-0">
                        {item.badge}
                      </span>
                    )}
                    {isActive && <ChevronRightIcon className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Bottom Trustee & Compliance Controls */}
      <div className="p-4 border-t border-white/10 bg-[#15131e] space-y-3">
        <div className="p-3 rounded-2xl bg-[#242031] border border-white/10 space-y-1">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#b6b3ff]">
            Assigned LIT
          </div>
          <div className="text-xs font-bold text-white truncate">
            {profile.litName || 'Sarah Jenkins, LIT'}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {profile.litFirm || 'BDO Canada Limited'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenEmailLog}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-200 border border-white/10 transition cursor-pointer"
            title="View automated LIT email dispatches"
          >
            <MailIcon className="w-3.5 h-3.5 text-[#b6b3ff]" />
            <span>LIT Log</span>
          </button>

          {onOpenCompliance ? (
            <button
              type="button"
              onClick={onOpenCompliance}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-200 border border-white/10 transition cursor-pointer"
              title="PIPEDA & OSB Compliance Safeguards"
            >
              <ShieldCheckeredIcon className="w-3.5 h-3.5 text-[#46e3a5]" />
              <span>Privacy</span>
            </button>
          ) : onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-200 border border-white/10 transition cursor-pointer"
            >
              <LockIcon className="w-3.5 h-3.5 text-slate-300" />
              <span>Sign Out</span>
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
};
