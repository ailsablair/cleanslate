import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Filter,
  HelpCircle,
  History,
  Home,
  Info,
  Landmark,
  Lightbulb,
  Link2,
  Lock,
  Mail,
  MapPin,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  Shapes,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Upload,
  UserCircle2,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';

export type CleanSlateIconComponent = React.ComponentType<
  React.SVGProps<SVGSVGElement> & { className?: string }
>;

type LucideWrappedProps = React.SVGProps<SVGSVGElement> & { className?: string };

function wrapLucideIcon(
  Icon: React.ComponentType<any>,
  displayName: string
): CleanSlateIconComponent {
  const Wrapped: CleanSlateIconComponent = ({ className = 'w-4 h-4', ...rest }: LucideWrappedProps) => (
    <Icon className={className} aria-hidden={rest['aria-hidden'] ?? true} {...rest} />
  );
  Wrapped.displayName = displayName;
  return Wrapped;
}

export const ArrowRightIcon = wrapLucideIcon(ArrowRight, 'ArrowRightIcon');
export const AutoGraphIcon = wrapLucideIcon(TrendingUp, 'AutoGraphIcon');
export const BankIcon = wrapLucideIcon(Landmark, 'BankIcon');
export const BarChartBoxIcon = wrapLucideIcon(BarChart3, 'BarChartBoxIcon');
export const BoltIcon = wrapLucideIcon(Sparkles, 'BoltIcon');
export const CalendarIcon = wrapLucideIcon(Calendar, 'CalendarIcon');
export const CameraIcon = wrapLucideIcon(Camera, 'CameraIcon');
export const CancelIcon = wrapLucideIcon(XCircle, 'CancelIcon');
export const CheckIcon = wrapLucideIcon(Check, 'CheckIcon');
export const ChevronDownIcon = wrapLucideIcon(ChevronDown, 'ChevronDownIcon');
export const ChevronLeftIcon = wrapLucideIcon(ChevronLeft, 'ChevronLeftIcon');
export const ChevronRightIcon = wrapLucideIcon(ChevronRight, 'ChevronRightIcon');
export const ClipboardIcon = wrapLucideIcon(ClipboardList, 'ClipboardIcon');
export const CloseIcon = wrapLucideIcon(X, 'CloseIcon');
export const CopyIcon = wrapLucideIcon(Copy, 'CopyIcon');
export const DownloadIcon = wrapLucideIcon(Download, 'DownloadIcon');
export const ExclamationCircleIcon = wrapLucideIcon(AlertCircle, 'ExclamationCircleIcon');
export const ExternalLinkIcon = wrapLucideIcon(ExternalLink, 'ExternalLinkIcon');
export const FilterIcon = wrapLucideIcon(Filter, 'FilterIcon');
export const HelpCircleIcon = wrapLucideIcon(HelpCircle, 'HelpCircleIcon');
export const HistoryIcon = wrapLucideIcon(History, 'HistoryIcon');
export const HomeIcon = wrapLucideIcon(Home, 'HomeIcon');
export const IdBadgeIcon = wrapLucideIcon(BadgeCheck, 'IdBadgeIcon');
export const InfoCircleIcon = wrapLucideIcon(Info, 'InfoCircleIcon');
export const LightbulbIcon = wrapLucideIcon(Lightbulb, 'LightbulbIcon');
export const LinkIcon = wrapLucideIcon(Link2, 'LinkIcon');
export const LockIcon = wrapLucideIcon(Lock, 'LockIcon');
export const MagicWandIcon = wrapLucideIcon(Wand2, 'MagicWandIcon');
export const MailIcon = wrapLucideIcon(Mail, 'MailIcon');
export const MapPinIcon = wrapLucideIcon(MapPin, 'MapPinIcon');
export const MenuIcon = wrapLucideIcon(Menu, 'MenuIcon');
export const PencilIcon = wrapLucideIcon(Pencil, 'PencilIcon');
export const PlusIcon = wrapLucideIcon(Plus, 'PlusIcon');
export const RefreshIcon = wrapLucideIcon(RefreshCw, 'RefreshIcon');
export const SaveIcon = wrapLucideIcon(Save, 'SaveIcon');
export const SendIcon = wrapLucideIcon(Send, 'SendIcon');
export const ShapesIcon = wrapLucideIcon(Shapes, 'ShapesIcon');
export const ShieldCheckeredIcon = wrapLucideIcon(ShieldCheck, 'ShieldCheckeredIcon');
export const ShieldIcon = wrapLucideIcon(Shield, 'ShieldIcon');
export const SparklesIcon = wrapLucideIcon(Sparkles, 'SparklesIcon');
export const SyncIcon = wrapLucideIcon(RefreshCw, 'SyncIcon');
export const TrashIcon = wrapLucideIcon(Trash2, 'TrashIcon');
export const TrendDownIcon = wrapLucideIcon(TrendingDown, 'TrendDownIcon');
export const TrendUpIcon = wrapLucideIcon(TrendingUp, 'TrendUpIcon');
export const TrophyIcon = wrapLucideIcon(Trophy, 'TrophyIcon');
export const UploadIcon = wrapLucideIcon(Upload, 'UploadIcon');
export const UserCircleIcon = wrapLucideIcon(UserCircle2, 'UserCircleIcon');
export const WarningTriangleIcon = wrapLucideIcon(AlertTriangle, 'WarningTriangleIcon');
