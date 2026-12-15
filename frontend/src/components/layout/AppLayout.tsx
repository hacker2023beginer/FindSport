import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CalendarCheck2,
  ChevronDown,
  Compass,
  Globe,
  Heart,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Shield,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { PageResponse, SystemStatusResponse } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export function AppLayout() {
  const { t } = useTranslation();
  const { user, lang, setLang, logout, unreadNotifications } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const canProvider = !!(user && ['PROVIDER', 'MODERATOR', 'ADMIN'].includes(user.role));
  const canModerate = !!(user && ['MODERATOR', 'ADMIN'].includes(user.role));
  const isAdmin = user?.role === 'ADMIN';

  const { data: systemStatus } = useQuery<SystemStatusResponse>({
    queryKey: ['system', 'status', lang],
    queryFn: () => api.get<SystemStatusResponse>('/api/v1/system/status'),
    staleTime: 60_000,
    retry: false,
  });

  const { data: modEventsCount = 0 } = useQuery<number>({
    queryKey: ['moderation', 'badge', 'events'],
    queryFn: async () => (await api.get<PageResponse<unknown>>('/api/v1/moderation/events?size=1')).totalElements,
    enabled: canModerate,
    staleTime: 60_000,
  });

  const { data: modProvidersCount = 0 } = useQuery<number>({
    queryKey: ['moderation', 'badge', 'providers'],
    queryFn: async () => (await api.get<PageResponse<unknown>>('/api/v1/moderation/providers?size=1')).totalElements,
    enabled: canModerate,
    staleTime: 60_000,
  });

  const { data: modReviewsCount = 0 } = useQuery<number>({
    queryKey: ['moderation', 'badge', 'reviews'],
    queryFn: async () => (await api.get<PageResponse<unknown>>('/api/v1/moderation/reviews?size=1')).totalElements,
    enabled: canModerate,
    staleTime: 60_000,
  });

  const totalPendingModeration = modEventsCount + modProvidersCount + modReviewsCount;

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150',
      isActive ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
    );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {t('brand.skipToContent')}
      </a>

      {systemStatus?.maintenanceMode && (
        <div
          role="status"
          className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-sm font-medium text-amber-950"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            {systemStatus.message ||
              (lang === 'EN'
                ? 'Scheduled platform maintenance is in progress.'
                : 'На платформе проводятся плановые регламентные работы.')}
          </span>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5">
            <Link to="/" className="flex items-center gap-2.5 group shrink-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-base font-extrabold text-white shadow-sm transition-transform duration-150 group-hover:scale-105">
                F<span className="text-emerald-400">.</span>
              </span>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Find<span className="text-emerald-600">Sport</span>
              </span>
            </Link>

            <nav aria-label={t('nav.menu')} className="hidden md:flex items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                {t('nav.home')}
              </NavLink>
              <NavLink to="/catalog" className={navLinkClass}>
                <Compass className="h-4 w-4" aria-hidden="true" />
                {t('nav.catalog')}
              </NavLink>
              <NavLink to="/map" className={navLinkClass}>
                <MapIcon className="h-4 w-4" aria-hidden="true" />
                {t('nav.map')}
              </NavLink>

              {user && (
                <>
                  <span className="mx-1.5 h-5 w-px bg-slate-200" aria-hidden="true" />
                  {user.role === 'USER' && (
                    <NavLink to="/account/bookings" className={navLinkClass}>
                      <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
                      {t('account.tabBookings')}
                    </NavLink>
                  )}
                  {user.role === 'PROVIDER' && (
                    <NavLink to="/provider" className={navLinkClass}>
                      <Briefcase className="h-4 w-4" aria-hidden="true" />
                      {t('nav.providerShort')}
                    </NavLink>
                  )}
                  {canModerate && (
                    <NavLink to="/moderation" className={navLinkClass}>
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      {t('nav.moderation')}
                      {totalPendingModeration > 0 && (
                        <span className="ml-0.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                          {totalPendingModeration > 99 ? '99+' : totalPendingModeration}
                        </span>
                      )}
                    </NavLink>
                  )}
                  {isAdmin && (
                    <NavLink to="/admin" className={navLinkClass}>
                      <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                      {t('nav.adminShort')}
                    </NavLink>
                  )}
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'RU' ? 'EN' : 'RU')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label={t('nav.language')}
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {lang === 'RU' ? 'EN' : 'RU'}
            </button>

            {user ? (
              <>
                <Link
                  to="/account/notifications"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  aria-label={t('nav.notifications')}
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white tabular-nums">
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </span>
                  )}
                </Link>

                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="hidden sm:inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white pl-2.5 pr-2 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                        {(user.displayName || user.email).charAt(0).toUpperCase()}
                      </span>
                      <span className="max-w-[140px] truncate">{user.displayName || user.email}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      align="end"
                      sideOffset={6}
                      className="z-50 min-w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
                    >
                      <div className="px-2.5 py-2 border-b border-slate-100 mb-1">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {user.displayName || user.email}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                        <Badge variant="emerald" className="mt-1.5">
                          {t(`roles.${user.role}`)}
                        </Badge>
                      </div>

                      <DropdownMenu.Item asChild>
                        <Link
                          to="/account/profile"
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                        >
                          <UserIcon className="h-4 w-4 text-slate-400" />
                          {t('account.tabProfile')}
                        </Link>
                      </DropdownMenu.Item>
                      <DropdownMenu.Item asChild>
                        <Link
                          to="/account/bookings"
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                        >
                          <CalendarCheck2 className="h-4 w-4 text-slate-400" />
                          {t('account.tabBookings')}
                        </Link>
                      </DropdownMenu.Item>
                      <DropdownMenu.Item asChild>
                        <Link
                          to="/account/favorites"
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                        >
                          <Heart className="h-4 w-4 text-slate-400" />
                          {t('account.tabFavorites')}
                        </Link>
                      </DropdownMenu.Item>
                      <DropdownMenu.Item asChild>
                        <Link
                          to="/account/security"
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                        >
                          <Shield className="h-4 w-4 text-slate-400" />
                          {t('account.tabSecurity')}
                        </Link>
                      </DropdownMenu.Item>

                      {(canProvider || canModerate || isAdmin) && (
                        <>
                          <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />
                          <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {t('nav.workspaces')}
                          </p>
                        </>
                      )}

                      {canProvider && (
                        <DropdownMenu.Item asChild>
                          <Link
                            to="/provider/profiles"
                            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                          >
                            <Briefcase className="h-4 w-4 text-slate-400" />
                            {t('nav.provider')}
                          </Link>
                        </DropdownMenu.Item>
                      )}
                      {canModerate && (
                        <DropdownMenu.Item asChild>
                          <Link
                            to="/moderation/events"
                            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                          >
                            <span className="flex items-center gap-2">
                              <ShieldCheck className="h-4 w-4 text-slate-400" />
                              {t('nav.moderation')}
                            </span>
                            {totalPendingModeration > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 tabular-nums">
                                {totalPendingModeration}
                              </span>
                            )}
                          </Link>
                        </DropdownMenu.Item>
                      )}
                      {isAdmin && (
                        <DropdownMenu.Item asChild>
                          <Link
                            to="/admin/dashboard"
                            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                          >
                            <LayoutDashboard className="h-4 w-4 text-slate-400" />
                            {t('nav.admin')}
                          </Link>
                        </DropdownMenu.Item>
                      )}
                      <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />
                      <DropdownMenu.Item
                        onSelect={handleLogout}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 focus:bg-rose-50 focus:outline-none cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        {t('nav.logout')}
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/login">{t('nav.login')}</Link>
                </Button>
                <Button variant="primary" size="sm" asChild>
                  <Link to="/register">{t('nav.register')}</Link>
                </Button>
              </div>
            )}

            {/* Mobile drawer trigger */}
            <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <Dialog.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  aria-label={t('nav.menu')}
                >
                  <Menu className="h-5 w-5" />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px]" />
                <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-72 max-w-[85vw] flex-col bg-white p-5 shadow-2xl overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <Dialog.Title className="text-base font-extrabold text-slate-900">
                      Find<span className="text-emerald-600">Sport</span>
                    </Dialog.Title>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        aria-label={t('common.close')}
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <nav className="mt-4 flex flex-1 flex-col gap-1">
                    <Link
                      to="/"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                    >
                      {t('nav.home')}
                    </Link>
                    <Link
                      to="/catalog"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                    >
                      {t('nav.catalog')}
                    </Link>
                    <Link
                      to="/map"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                    >
                      {t('nav.map')}
                    </Link>

                    <div className="my-2 h-px bg-slate-100" />

                    {user ? (
                      <>
                        <div className="px-3 py-2">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {user.displayName || user.email}
                          </p>
                          <Badge variant="emerald" className="mt-1">
                            {t(`roles.${user.role}`)}
                          </Badge>
                        </div>
                        <Link
                          to="/account/profile"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                        >
                          {t('account.tabProfile')}
                        </Link>
                        <Link
                          to="/account/bookings"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                        >
                          {t('account.tabBookings')}
                        </Link>
                        <Link
                          to="/account/favorites"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                        >
                          {t('account.tabFavorites')}
                        </Link>
                        {canProvider && (
                          <Link
                            to="/provider/profiles"
                            onClick={() => setMobileOpen(false)}
                            className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                          >
                            {t('nav.provider')}
                          </Link>
                        )}
                        {canModerate && (
                          <Link
                            to="/moderation/events"
                            onClick={() => setMobileOpen(false)}
                            className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                          >
                            <span>{t('nav.moderation')}</span>
                            {totalPendingModeration > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                                {totalPendingModeration}
                              </span>
                            )}
                          </Link>
                        )}
                        {isAdmin && (
                          <Link
                            to="/admin/dashboard"
                            onClick={() => setMobileOpen(false)}
                            className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                          >
                            {t('nav.admin')}
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="mt-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          {t('nav.logout')}
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col gap-2 pt-2">
                        <Button variant="primary" asChild onClick={() => setMobileOpen(false)}>
                          <Link to="/login">{t('nav.login')}</Link>
                        </Button>
                        <Button variant="outline" asChild onClick={() => setMobileOpen(false)}>
                          <Link to="/register">{t('nav.register')}</Link>
                        </Button>
                      </div>
                    )}
                  </nav>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Link to="/" className="inline-flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-extrabold text-white">
                  F<span className="text-emerald-400">.</span>
                </span>
                <span className="text-base font-extrabold text-slate-900">
                  Find<span className="text-emerald-600">Sport</span>
                </span>
              </Link>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">{t('brand.tagline')}</p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">{t('footer.platform')}</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  <Link to="/catalog" className="hover:text-emerald-700">
                    {t('nav.catalog')}
                  </Link>
                </li>
                <li>
                  <Link to="/map" className="hover:text-emerald-700">
                    {t('nav.map')}
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-emerald-700">
                    {t('footer.about')}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">{t('footer.support')}</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  <Link to="/help" className="hover:text-emerald-700">
                    {t('footer.help')}
                  </Link>
                </li>
                <li>
                  <Link to="/contacts" className="hover:text-emerald-700">
                    {t('footer.contacts')}
                  </Link>
                </li>
                <li>
                  <Link to="/publishing-rules" className="hover:text-emerald-700">
                    {t('footer.rules')}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">{t('footer.legal')}</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  <Link to="/privacy" className="hover:text-emerald-700">
                    {t('footer.privacy')}
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-emerald-700">
                    {t('footer.terms')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-400">
            {t('footer.copyright', { year: new Date().getFullYear() })}
          </div>
        </div>
      </footer>
    </div>
  );
}
