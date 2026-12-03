import React, { useState } from 'react';
import {
  ChevronDownIcon,
  CloseIcon,
  DownloadIcon,
  HelpCircleIcon,
  LockIcon,
  MailIcon,
  MenuIcon,
  PlusIcon,
  ShieldCheckeredIcon,
  SyncIcon,
  UploadIcon,
  UserCircleIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { BrandLogo } from './BrandLogo';
import { DropdownMenu, DropdownMenuItem } from './DropdownMenu';
import { NavTab, SIDEBAR_NAV_ITEMS } from './Sidebar';
import { UserProfile } from '../types';

interface HeaderProps {
  title: string;
  mobileTitle?: string;
  profile: UserProfile;
  unreadDispatchesCount: number;
  onOpenEmailLog: () => void;
  onSyncBankAccounts?: () => void;
  isSyncing?: boolean;
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onDownloadReport?: () => void;
  onExportAuditPacket?: () => void;
  onLogout?: () => void;
  onOpenCompliance?: () => void;
  onNewTransaction?: () => void;
  onUploadReceipt?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  mobileTitle,
  profile,
  unreadDispatchesCount,
  onOpenEmailLog,
  onSyncBankAccounts,
  isSyncing = false,
  currentTab,
  onSelectTab,
  onDownloadReport,
  onExportAuditPacket,
  onLogout,
  onOpenCompliance,
  onNewTransaction,
  onUploadReceipt,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const initials = `${profile.firstName?.[0] || 'C'}${profile.lastName?.[0] || 'U'}`.toUpperCase();

  const profileMenuItems: DropdownMenuItem[] = [
    {
      id: 'profile',
      label: 'Profile & LIT Settings',
      icon: UserCircleIcon,
      onClick: () => onSelectTab('user-profile'),
    },
    {
      id: 'email-log',
      label: `LIT Dispatches (${unreadDispatchesCount})`,
      icon: MailIcon,
      onClick: onOpenEmailLog,
    },
    ...(onOpenCompliance
      ? [
          {
            id: 'compliance',
            label: 'PIPEDA & OSB Safeguards',
            icon: ShieldCheckeredIcon,
            onClick: onOpenCompliance,
          },
        ]
      : []),
    {
      id: 'support',
      label: 'Support & Trustee Help',
      icon: HelpCircleIcon,
      onClick: () => onSelectTab('support'),
    },
    ...(onLogout
      ? [
          {
            id: 'logout',
            label: 'Sign Out',
            icon: LockIcon,
            onClick: onLogout,
            hasDividerAbove: true,
            danger: true,
          },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#242031]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between gap-3">
        {/* Left: Mobile Menu Button + Page Heading */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 rounded-xl bg-[#34314C] text-white border border-white/15 hover:bg-[#3f3b5c] transition cursor-pointer shrink-0"
          >
            {isMobileMenuOpen ? <CloseIcon className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
          </button>

          <div className="min-w-0">
            {mobileTitle ? (
              <>
                <h1 className="sm:hidden text-sm font-black uppercase tracking-wider text-white truncate">
                  {mobileTitle}
                </h1>
                <h1 className="hidden sm:block text-lg lg:text-xl font-black uppercase tracking-wider text-white truncate">
                  {title}
                </h1>
              </>
            ) : (
              <h1 className="text-sm sm:text-lg lg:text-xl font-black uppercase tracking-wider text-white truncate">
                {title}
              </h1>
            )}
          </div>
        </div>

        {/* Right: Contextual Actions + Dispatches + Profile Dropdown */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {onSyncBankAccounts && (
            <CleanSlateButton
              variant="periwinkle"
              size="sm"
              leftIcon={SyncIcon}
              iconClassName={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              onClick={onSyncBankAccounts}
              disabled={isSyncing}
            >
              <span className="hidden sm:inline">{isSyncing ? 'Syncing...' : 'Sync Accounts'}</span>
              <span className="sm:hidden">{isSyncing ? 'Sync...' : 'Sync'}</span>
            </CleanSlateButton>
          )}

          {onNewTransaction && (
            <CleanSlateButton
              variant="yellow"
              size="sm"
              leftIcon={PlusIcon}
              onClick={onNewTransaction}
            >
              <span className="hidden sm:inline">Add Transaction</span>
              <span className="sm:hidden">New Tx</span>
            </CleanSlateButton>
          )}

          {onUploadReceipt && (
            <CleanSlateButton
              variant="yellow"
              size="sm"
              leftIcon={UploadIcon}
              onClick={onUploadReceipt}
            >
              <span className="hidden sm:inline">Upload Document</span>
              <span className="sm:hidden">Upload</span>
            </CleanSlateButton>
          )}

          {onDownloadReport && (
            <CleanSlateButton
              variant="dark-periwinkle"
              size="sm"
              leftIcon={DownloadIcon}
              onClick={onDownloadReport}
              className="hidden md:inline-flex"
            >
              Form 65 PDF
            </CleanSlateButton>
          )}

          {onExportAuditPacket && (
            <CleanSlateButton
              variant="dark-yellow"
              size="sm"
              leftIcon={DownloadIcon}
              onClick={onExportAuditPacket}
              className="hidden md:inline-flex"
            >
              Audit Packet
            </CleanSlateButton>
          )}

          <button
            type="button"
            onClick={onOpenEmailLog}
            title="Automated LIT Email Dispatches"
            className="relative p-2 rounded-xl bg-[#34314C] hover:bg-[#3f3b5c] border border-white/15 text-[#b6b3ff] transition cursor-pointer"
          >
            <MailIcon className="w-4 h-4" />
            {unreadDispatchesCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F9F45D] text-[#101010] border border-[#010101] text-[10px] font-black flex items-center justify-center tabular-nums">
                {unreadDispatchesCount}
              </span>
            )}
          </button>

          <DropdownMenu
            align="right"
            items={profileMenuItems}
            trigger={
              <div className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl bg-[#34314C] hover:bg-[#3f3b5c] border border-white/15 transition">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={`${profile.firstName} ${profile.lastName}`}
                    className="w-7 h-7 rounded-lg object-cover border border-white/20"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-[#AEBBFD] text-[#1d1a27] font-black text-xs flex items-center justify-center">
                    {initials}
                  </div>
                )}
                <span className="hidden md:inline text-xs font-bold text-white max-w-[120px] truncate">
                  {profile.firstName}
                </span>
                <ChevronDownIcon className="w-3.5 h-3.5 text-slate-300" />
              </div>
            }
          />
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#1b1825] px-4 py-4 space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <BrandLogo variant="brand-white" className="h-5 w-auto object-contain" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#b6b3ff]">
              Mobile Navigation
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {SIDEBAR_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-[#F9F45D] text-[#1d1a27] border-[1.5px] border-[#010101]'
                      : 'bg-[#242031] text-slate-200 border border-white/10 hover:bg-white/10'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#1d1a27]' : 'text-[#b6b3ff]'
                    }`}
                  />
                  <span className="truncate">{item.mobileLabel || item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
