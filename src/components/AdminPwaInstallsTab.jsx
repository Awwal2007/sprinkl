import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Smartphone,
  Monitor,
  Tablet,
  Download,
  Search,
  RefreshCw,
  Users,
  Globe,
  Activity,
  ChevronLeft,
  ChevronRight,
  FileDown,
  UserCheck,
  Clock,
} from 'lucide-react';
import api from '../api/client';
import TableSkeleton, { MobileCardSkeleton } from './TableSkeleton';

const SOURCE_LABELS = {
  native_prompt: { label: 'Install Prompt', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' },
  navbar_button: { label: 'Navbar Button', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30' },
  ios_guide: { label: 'iOS Guide', cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30' },
  standalone_launch: { label: 'Standalone App', cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30' },
};

function DeviceIcon({ device }) {
  if (device === 'Desktop') return <Monitor className="w-4 h-4 text-sky-500 shrink-0" />;
  if (device === 'Tablet') return <Tablet className="w-4 h-4 text-indigo-500 shrink-0" />;
  return <Smartphone className="w-4 h-4 text-emerald-500 shrink-0" />;
}

export default function AdminPwaInstallsTab() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [userType, setUserType] = useState('all');

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['adminPwaInstalls', page, search, deviceFilter, userType],
    queryFn: async () => {
      const res = await api.get('/admin/pwa-installs', {
        params: {
          page,
          limit: 15,
          search: search.trim() || undefined,
          device: deviceFilter,
          userType,
        },
      });
      return res.data;
    },
    keepPreviousData: true,
  });

  const stats = data?.stats || {
    totalInstalls: 0,
    registeredUsersCount: 0,
    guestInstallsCount: 0,
    installsToday: 0,
    installsThisWeek: 0,
    activeLast24h: 0,
    byDevice: { Mobile: 0, Desktop: 0, Tablet: 0 },
    byPlatform: [],
  };

  const installs = data?.installs || [];
  const pagination = data?.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 };

  const handleExportCsv = () => {
    if (!installs.length) return;
    const headers = [
      'Name',
      'Email',
      'Account Type',
      'Device',
      'Platform',
      'OS',
      'Browser',
      'City',
      'Country',
      'IP',
      'Source',
      'Launches',
      'Installed At',
      'Last Opened At',
    ];

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = installs.map((item) => {
      const name = item.user?.fullName || item.userName || 'Guest Visitor';
      const email = item.user?.email || item.userEmail || '—';
      const type = item.user ? 'Registered' : 'Guest';
      return [
        name,
        email,
        type,
        item.device,
        item.platform,
        item.os,
        item.browser,
        item.city || 'Unknown',
        item.country || 'Unknown',
        item.ip || '',
        item.installSource,
        item.launchCount || 1,
        item.installedAt ? new Date(item.installedAt).toISOString() : '',
        item.lastOpenedAt ? new Date(item.lastOpenedAt).toISOString() : '',
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sprinkl-pwa-installs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* ─── KPI Stat Cards ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Total App Installs
            </span>
            <div className="w-8 h-8 rounded-xl bg-brand-500/15 text-emerald-600 dark:text-brand-400 flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-gray-950 dark:text-white font-mono">
            {stats.totalInstalls.toLocaleString()}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-brand-400 font-semibold mt-1">
            +{stats.installsToday} today · +{stats.installsThisWeek} this week
          </p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Registered Users
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-gray-950 dark:text-white font-mono">
            {stats.registeredUsersCount.toLocaleString()}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-dark-muted font-medium mt-1">
            {stats.guestInstallsCount.toLocaleString()} guest / unauthenticated installs
          </p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Device Breakdown
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Smartphone className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <p className="text-2xl font-black text-gray-950 dark:text-white font-mono">
              {stats.byDevice.Mobile || 0}
            </p>
            <span className="text-xs font-bold text-gray-500 dark:text-dark-muted">Mobile</span>
          </div>
          <p className="text-[11px] text-gray-500 dark:text-dark-muted font-medium mt-1">
            {stats.byDevice.Desktop || 0} Desktop · {stats.byDevice.Tablet || 0} Tablet
          </p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Active App Users (24h)
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-gray-950 dark:text-white font-mono">
            {stats.activeLast24h.toLocaleString()}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-dark-muted font-medium mt-1">
            Opened Sprinkl PWA in last 24 hours
          </p>
        </div>
      </div>

      {/* ─── Platform Breakdown Strip ─── */}
      {stats.byPlatform?.length > 0 && (
        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted mr-1">
            Platforms:
          </span>
          {stats.byPlatform.map((p) => {
            const pct = stats.totalInstalls > 0 ? Math.round((p.count / stats.totalInstalls) * 100) : 0;
            return (
              <span
                key={p.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-xs font-bold text-gray-800 dark:text-slate-200"
              >
                <span>{p.name}</span>
                <span className="font-mono text-emerald-600 dark:text-brand-400">{p.count}</span>
                <span className="text-[10px] text-gray-400 dark:text-dark-muted">({pct}%)</span>
              </span>
            );
          })}
        </div>
      )}

      {/* ─── Main Installs Directory Card ─── */}
      <section className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-gray-950 dark:text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-brand-500" />
              <span>PWA App Downloads &amp; Installs</span>
            </h2>
            <p className="text-xs text-gray-500 dark:text-dark-muted mt-0.5">
              Users and devices that installed Sprinkl to their home screen or desktop.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!installs.length}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-dark-bg dark:hover:bg-slate-800 border border-gray-200 dark:border-dark-border text-xs font-bold text-gray-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5 text-brand-500" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => refetch()}
              className="px-3 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between pt-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, city, country, OS, browser..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-xs text-gray-900 dark:text-white focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Device Filter */}
            <div className="flex items-center gap-1 bg-gray-100 dark:bg-dark-bg p-1 rounded-xl border border-gray-200 dark:border-dark-border">
              {['all', 'Mobile', 'Desktop', 'Tablet'].map((dev) => (
                <button
                  key={dev}
                  type="button"
                  onClick={() => {
                    setDeviceFilter(dev);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    deviceFilter === dev
                      ? 'bg-brand-500 text-slate-950 shadow-sm'
                      : 'text-gray-600 dark:text-slate-400 hover:text-gray-950 dark:hover:text-white'
                  }`}
                >
                  {dev === 'all' ? 'All Devices' : dev}
                </button>
              ))}
            </div>

            {/* User Type Filter */}
            <div className="flex items-center gap-1 bg-gray-100 dark:bg-dark-bg p-1 rounded-xl border border-gray-200 dark:border-dark-border">
              {[
                { id: 'all', label: 'All' },
                { id: 'registered', label: 'Registered' },
                { id: 'guest', label: 'Guests' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setUserType(opt.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    userType === opt.id
                      ? 'bg-brand-500 text-slate-950 shadow-sm'
                      : 'text-gray-600 dark:text-slate-400 hover:text-gray-950 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table / Mobile Cards */}
        {isLoading ? (
          <>
            <div className="sm:hidden">
              <MobileCardSkeleton count={4} />
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <TableSkeleton rows={5} cols={6} colWidths={['w-40', 'w-36', 'w-32', 'w-24', 'w-16', 'w-28']} />
              </table>
            </div>
          </>
        ) : installs.length > 0 ? (
          <>
            {/* Mobile Card List */}
            <div className="sm:hidden space-y-3">
              {installs.map((item) => {
                const name = item.user?.fullName || item.userName || 'Guest Visitor';
                const email = item.user?.email || item.userEmail;
                const src = SOURCE_LABELS[item.installSource] || SOURCE_LABELS.native_prompt;
                return (
                  <div
                    key={item._id}
                    className="p-3.5 rounded-xl bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-brand-500/15 text-emerald-600 dark:text-brand-400 font-black text-xs flex items-center justify-center shrink-0">
                          {item.user ? name.charAt(0).toUpperCase() : <Users className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate">{name}</p>
                          <p className="text-[11px] text-gray-500 dark:text-dark-muted truncate">
                            {email || 'Unauthenticated device'}
                          </p>
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${src.cls}`}>
                        {src.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600 dark:text-slate-300 pt-1 border-t border-gray-200 dark:border-dark-border/60">
                      <div className="flex items-center gap-1.5">
                        <DeviceIcon device={item.device} />
                        <span className="truncate">{item.os}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span className="truncate">
                          {item.city || 'Unknown'}, {item.country || 'Unknown'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-gray-500 dark:text-dark-muted">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{new Date(item.installedAt).toLocaleDateString()}</span>
                      </div>
                      <div className="text-right font-mono font-bold text-emerald-600 dark:text-brand-400">
                        {item.launchCount || 1} {(item.launchCount || 1) === 1 ? 'open' : 'opens'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-dark-border text-[11px] uppercase tracking-wider text-gray-500 dark:text-dark-muted">
                    <th className="py-2.5 px-3">User / Account</th>
                    <th className="py-2.5 px-3">Device &amp; Platform</th>
                    <th className="py-2.5 px-3">Location &amp; IP</th>
                    <th className="py-2.5 px-3">Install Source</th>
                    <th className="py-2.5 px-3 text-center">Opens</th>
                    <th className="py-2.5 px-3 text-right">Installed / Last Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-dark-border/60 text-xs">
                  {installs.map((item) => {
                    const name = item.user?.fullName || item.userName || 'Guest Visitor';
                    const email = item.user?.email || item.userEmail;
                    const isOnline = Boolean(item.user?.isOnline);
                    const src = SOURCE_LABELS[item.installSource] || SOURCE_LABELS.native_prompt;

                    return (
                      <tr key={item._id} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="relative w-8 h-8 rounded-full bg-brand-500/15 text-emerald-600 dark:text-brand-400 font-black text-xs flex items-center justify-center shrink-0">
                              {item.user ? name.charAt(0).toUpperCase() : <Users className="w-3.5 h-3.5" />}
                              {isOnline && (
                                <span
                                  title="Online now"
                                  className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-dark-card absolute -bottom-0.5 -right-0.5"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-gray-900 dark:text-white truncate max-w-[180px]">
                                  {name}
                                </span>
                                {!item.user && (
                                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                    Guest
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-500 dark:text-dark-muted truncate max-w-[200px]">
                                {email || `Device ${item.deviceId?.slice(0, 8)}...`}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <DeviceIcon device={item.device} />
                            <div>
                              <p className="font-semibold text-gray-900 dark:text-slate-100">
                                {item.os} · {item.browser}
                              </p>
                              <p className="text-[11px] text-gray-500 dark:text-dark-muted">
                                {item.device}
                                {item.screenResolution ? ` · ${item.screenResolution}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-semibold text-gray-800 dark:text-slate-200">
                            {item.city || 'Unknown'}, {item.country || 'Unknown'}
                          </p>
                          <p className="text-[11px] font-mono text-gray-500 dark:text-dark-muted">
                            {item.ip || '—'}
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${src.cls}`}>
                            {src.label}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-dark-bg border border-gray-200 dark:border-dark-border font-mono font-bold text-emerald-600 dark:text-brand-400">
                            {item.launchCount || 1}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <p className="font-semibold text-gray-800 dark:text-slate-200">
                            {new Date(item.installedAt).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-dark-muted">
                            Active {new Date(item.lastOpenedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 dark:text-dark-muted border-t border-gray-200 dark:border-dark-border/70">
                <p>
                  Showing{' '}
                  <span className="font-semibold text-gray-900 dark:text-slate-200">
                    {(page - 1) * pagination.limit + 1}
                  </span>{' '}
                  to{' '}
                  <span className="font-semibold text-gray-900 dark:text-slate-200">
                    {Math.min(page * pagination.limit, pagination.total)}
                  </span>{' '}
                  of <span className="font-semibold text-gray-900 dark:text-slate-200">{pagination.total}</span> installs
                </p>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-1.5 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 py-1 font-mono text-xs font-bold text-gray-800 dark:text-slate-200">
                    {page} / {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    disabled={page === pagination.totalPages}
                    className="p-1.5 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="py-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-dark-bg border border-gray-200 dark:border-dark-border flex items-center justify-center mx-auto text-gray-400">
              <Smartphone className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-gray-700 dark:text-slate-300">No PWA app installs recorded yet</p>
            <p className="text-xs text-gray-500 dark:text-dark-muted max-w-sm mx-auto">
              As soon as users install Sprinkl via the install prompt or open the installed app, they will appear here automatically.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
