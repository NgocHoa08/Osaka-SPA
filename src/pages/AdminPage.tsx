import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArticleManager } from '../components/admin/ArticleManager';
import { EmailConfigPanel } from '../components/admin/EmailConfigPanel';
import { WebsiteContentManager } from '../components/admin/WebsiteContentManager';
import { Button, Logo, Modal } from '../components/ui';
import { useCatalog, type Article, type Branch } from '../context/CatalogContext';
import { useUI } from '../context/UIContext';
import { useDocumentTitle } from '../hooks';
import {
  api,
  ApiError,
  clearAdminSession,
  getAdminToken,
  getSavedAdminUser,
  type AdminAccount,
  type AdminRole,
  type AdminSummary,
  type AdminUser,
  type ConsultationItem,
  type OrderStreamEvent,
} from '../lib/api';
import { statusLabel, type Booking, type BookingStatus } from '../lib/booking';
import { formatDateVn, formatVnd, toIsoDate, weekdayVn } from '../lib/format';
import { downloadIcs } from '../lib/ics';
import './pages.css';

type AdminTab = 'bookings' | 'consultations' | 'articles' | 'content' | 'config' | 'email';

interface AccountFormState {
  mode: 'create' | 'edit';
  id?: number;
  username: string;
  displayName: string;
  role: AdminRole;
  branchId: string;
  password: string;
  isActive: boolean;
}

interface BranchDraft {
  name: string;
  shortName: string;
  address: string;
  phone: string;
  hours: string;
  capacity: string;
  notificationEmail: string;
}

const emptySummary: AdminSummary = {
  total: 0,
  today: 0,
  pending: 0,
  confirmed: 0,
  revenue: 0,
  unhandledConsultations: 0,
};

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 gentle notification chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.13 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.3);
    });
    window.setTimeout(() => void ctx.close(), 700);
  } catch {
    /* ignore audio restriction errors */
  }
}

export default function AdminPage() {
  useDocumentTitle('Quản trị lịch hẹn');
  const { toast } = useUI();
  const { branches, findTreatment, findBranch, reloadCatalog } = useCatalog();

  const [user, setUser] = useState<AdminUser | null>(() => (getAdminToken() ? getSavedAdminUser() : null));
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getAdminToken()));

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Navigation & realtime state
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [streamStatus, setStreamStatus] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newBookingIds, setNewBookingIds] = useState<Set<string>>(() => new Set());
  const [newConsultIds, setNewConsultIds] = useState<Set<string>>(() => new Set());

  // Dashboard data
  const [summary, setSummary] = useState<AdminSummary>(emptySummary);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [consultations, setConsultations] = useState<ConsultationItem[]>([]);
  const [adminArticles, setAdminArticles] = useState<Article[]>([]);
  const [articlesLoading, setArticlesLoading] = useState(false);
  const [loading, setLoading] = useState(false);

  // Booking filters
  const [status, setStatus] = useState<'all' | BookingStatus>('all');
  const [branch, setBranch] = useState('all');
  const [date, setDate] = useState('');
  const [q, setQ] = useState('');

  // Order detail modal
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [resendingMailId, setResendingMailId] = useState<string | null>(null);

  // SuperAdmin: Accounts & Branch Config state
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountScopeFilter, setAccountScopeFilter] = useState<string>('all'); // 'all' | 'super' | branchId
  const [accountModal, setAccountModal] = useState<AccountFormState | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [branchDrafts, setBranchDrafts] = useState<Record<string, BranchDraft>>({});
  const [savingBranchId, setSavingBranchId] = useState<string | null>(null);

  // Change password modal
  const [pwOpen, setPwOpen] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const isSuperAdmin = user?.role === 'SuperAdmin';
  const scopedBranchName =
    user?.branchName ?? (user?.branchId ? findBranch(user.branchId)?.name : null) ?? user?.branchId ?? '';

  const resetSessionUi = useCallback(() => {
    setActiveTab('bookings');
    setStatus('all');
    setBranch('all');
    setDate('');
    setQ('');
    setDetailBooking(null);
    setAccountModal(null);
    setAccounts([]);
    setAdminArticles([]);
    setNewBookingIds(new Set());
    setNewConsultIds(new Set());
    setStreamStatus('connecting');
  }, []);

  const handleAuthError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        clearAdminSession();
        setUser(null);
        resetSessionUi();
        toast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 'error');
        return true;
      }
      return false;
    },
    [resetSessionUi, toast],
  );

  // Sync editable branch drafts from catalog
  useEffect(() => {
    setBranchDrafts((prev) => {
      const next: Record<string, BranchDraft> = {};
      for (const b of branches) {
        next[b.id] = prev[b.id] ?? {
          name: b.name,
          shortName: b.shortName,
          address: b.address,
          phone: b.phone,
          hours: b.hours,
          capacity: String(b.capacity),
          notificationEmail: b.notificationEmail ?? '',
        };
      }
      return next;
    });
  }, [branches]);

  // Verify existing token on mount
  useEffect(() => {
    if (!getAdminToken()) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((me) => setUser(me))
      .catch(() => {
        clearAdminSession();
        setUser(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  const loadAll = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (!user) return;
      if (!silent) setLoading(true);
      try {
        const [sum, bk, cs] = await Promise.all([
          api.adminSummary(signal),
          api.adminBookings(
            {
              status: status === 'all' ? undefined : status,
              branch: isSuperAdmin && branch !== 'all' ? branch : undefined,
              date: date || undefined,
              q: q.trim() || undefined,
            },
            signal,
          ),
          api.adminConsultations(signal),
        ]);
        setSummary(sum);
        setBookings(bk);
        setConsultations(cs);
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !handleAuthError(err) && !silent) {
          toast('Không thể tải dữ liệu quản trị từ máy chủ.', 'error');
        }
      } finally {
        if (!signal?.aborted && !silent) setLoading(false);
      }
    },
    [user, isSuperAdmin, status, branch, date, q, handleAuthError, toast],
  );

  const loadAccounts = useCallback(
    async (signal?: AbortSignal) => {
      if (!user || user.role !== 'SuperAdmin') return;
      setAccountsLoading(true);
      try {
        const list = await api.adminAccounts(signal);
        setAccounts(list);
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !handleAuthError(err)) {
          toast('Không thể tải danh sách tài khoản theo cơ sở.', 'error');
        }
      } finally {
        if (!signal?.aborted) setAccountsLoading(false);
      }
    },
    [user, handleAuthError, toast],
  );

  const loadArticles = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return;
      setArticlesLoading(true);
      try {
        const list = await api.adminArticles(signal);
        setAdminArticles(list);
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !handleAuthError(err)) {
          toast('Không thể tải danh sách bài viết Cẩm nang.', 'error');
        }
      } finally {
        if (!signal?.aborted) setArticlesLoading(false);
      }
    },
    [user, handleAuthError, toast],
  );

  // Load bookings & consultations whenever filters or user change
  useEffect(() => {
    if (!user) return;
    const ac = new AbortController();
    const timer = window.setTimeout(() => void loadAll(ac.signal), q ? 200 : 0);
    return () => {
      window.clearTimeout(timer);
      ac.abort();
    };
  }, [user, loadAll, q]);

  // Load branch accounts when SuperAdmin logs in or opens config tab
  useEffect(() => {
    if (!user || user.role !== 'SuperAdmin') return;
    const ac = new AbortController();
    void loadAccounts(ac.signal);
    return () => ac.abort();
  }, [user, loadAccounts]);

  // Load Cẩm nang articles when logged in
  useEffect(() => {
    if (!user) return;
    const ac = new AbortController();
    void loadArticles(ac.signal);
    return () => ac.abort();
  }, [user, loadArticles]);

  // Keep refs for SSE callback so stream does not reconnect on every filter keystroke
  const loadAllRef = useRef(loadAll);
  loadAllRef.current = loadAll;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const findBranchRef = useRef(findBranch);
  findBranchRef.current = findBranch;
  const filtersRef = useRef({ status, branch, date, q, isSuperAdmin });
  filtersRef.current = { status, branch, date, q, isSuperAdmin };

  // Real-time SSE subscription for incoming customer bookings & consultation requests
  useEffect(() => {
    if (!user) return;
    setStreamStatus('connecting');

    const unsubscribe = api.subscribeOrderStream({
      onStatus: (st) => setStreamStatus(st),
      onUnauthorized: () => {
        clearAdminSession();
        setUser(null);
        resetSessionUi();
        toast('Phiên đăng nhập đã hết hạn hoặc tài khoản đã bị khóa.', 'error');
      },
      onEvent: (evt: OrderStreamEvent) => {
        if (evt.type === 'booking.created' && evt.booking) {
          const incoming = evt.booking;
          setNewBookingIds((prev) => {
            const next = new Set(prev);
            next.add(incoming.id);
            return next;
          });

          const f = filtersRef.current;
          const matchesFilter =
            (f.status === 'all' || incoming.status === f.status) &&
            (!f.isSuperAdmin || f.branch === 'all' || incoming.branchId === f.branch) &&
            (!f.date || incoming.date === f.date) &&
            !f.q.trim();

          if (matchesFilter) {
            setBookings((prev) => (prev.some((b) => b.id === incoming.id) ? prev : [incoming, ...prev]));
          }

          const brName = findBranchRef.current(incoming.branchId)?.shortName ?? incoming.branchId;
          toast(`Đơn đặt lịch mới ${incoming.id}: ${incoming.name} (${brName})`);
          if (soundRef.current) playOrderChime();
          void loadAllRef.current(undefined, true);
        } else if ((evt.type === 'booking.updated' || evt.type === 'booking.cancelled') && evt.booking) {
          const updated = evt.booking;
          setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
          setDetailBooking((prev) => (prev && prev.id === updated.id ? updated : prev));
          if (evt.type === 'booking.cancelled') {
            toast(`Đơn ${updated.id} (${updated.name}) đã được hủy.`, 'info');
          }
          void loadAllRef.current(undefined, true);
        } else if (evt.type === 'consultation.created' && evt.consultation) {
          const incoming = evt.consultation;
          setNewConsultIds((prev) => {
            const next = new Set(prev);
            next.add(incoming.id);
            return next;
          });
          setConsultations((prev) => (prev.some((c) => c.id === incoming.id) ? prev : [incoming, ...prev]));
          toast(`Yêu cầu tư vấn mới: ${incoming.name} (${incoming.phone})`);
          if (soundRef.current) playOrderChime();
          void loadAllRef.current(undefined, true);
        }
      },
    });

    return unsubscribe;
  }, [user?.username, resetSessionUi, toast]);

  const onLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await api.login(username.trim(), password);
      resetSessionUi();
      setUser({
        username: res.username,
        displayName: res.displayName,
        role: res.role,
        branchId: res.branchId,
        branchName: res.branchName,
      });
      setPassword('');
      toast(`Chào mừng ${res.displayName}!`);
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Không thể kết nối máy chủ .NET API');
    } finally {
      setLoggingIn(false);
    }
  };

  const onLogout = () => {
    clearAdminSession();
    setUser(null);
    resetSessionUi();
    toast('Đã đăng xuất');
  };

  const clearNewBookingMark = (id: string) => {
    setNewBookingIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const onUpdateStatus = async (id: string, nextStatus: BookingStatus) => {
    try {
      const updated = await api.adminUpdateBookingStatus(id, nextStatus);
      clearNewBookingMark(id);
      setDetailBooking((prev) => (prev && prev.id === id ? updated : prev));
      toast(`Đã cập nhật trạng thái: ${statusLabel[nextStatus]}`);
      void loadAll(undefined, true);
    } catch (err) {
      if (!handleAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể cập nhật trạng thái lịch hẹn.', 'error');
      }
    }
  };

  const onToggleConsult = async (id: string, handled: boolean) => {
    try {
      await api.adminUpdateConsultationHandled(id, handled);
      setNewConsultIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      void loadAll(undefined, true);
    } catch (err) {
      if (!handleAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể cập nhật yêu cầu tư vấn.', 'error');
      }
    }
  };

  const onExportCsv = async () => {
    try {
      const blob = await api.adminExportBookingsCsv({
        status: status === 'all' ? undefined : status,
        branch: isSuperAdmin && branch !== 'all' ? branch : undefined,
        date: date || undefined,
        q: q.trim() || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = user?.branchId ? `-${user.branchId}` : '';
      a.download = `osaka-bookings${suffix}-${toIsoDate(new Date())}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      if (!handleAuthError(err)) toast('Không thể xuất file CSV.', 'error');
    }
  };

  const onChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    try {
      const res = await api.changePassword(curPw, newPw);
      toast(res.message);
      setPwOpen(false);
      setCurPw('');
      setNewPw('');
    } catch (err) {
      if (!handleAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Đổi mật khẩu thất bại', 'error');
      }
    } finally {
      setPwBusy(false);
    }
  };

  // ================= SuperAdmin Account & Branch Config handlers =================
  const openCreateAccount = () => {
    const defaultBranch =
      accountScopeFilter !== 'all' && accountScopeFilter !== 'super'
        ? accountScopeFilter
        : branches[0]?.id ?? 'nghia-tan';
    setAccountError('');
    setAccountModal({
      mode: 'create',
      username: '',
      displayName: '',
      role: accountScopeFilter === 'super' ? 'SuperAdmin' : 'BranchAdmin',
      branchId: defaultBranch,
      password: '',
      isActive: true,
    });
  };

  const openEditAccount = (acc: AdminAccount) => {
    setAccountError('');
    setAccountModal({
      mode: 'edit',
      id: acc.id,
      username: acc.username,
      displayName: acc.displayName,
      role: acc.role,
      branchId: acc.branchId ?? branches[0]?.id ?? 'nghia-tan',
      password: '',
      isActive: acc.isActive,
    });
  };

  const onSaveAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!accountModal) return;
    setAccountError('');
    setAccountBusy(true);
    try {
      if (accountModal.mode === 'create') {
        const created = await api.adminCreateAccount({
          username: accountModal.username.trim(),
          password: accountModal.password,
          displayName: accountModal.displayName.trim(),
          role: accountModal.role,
          branchId: accountModal.role === 'SuperAdmin' ? null : accountModal.branchId,
        });
        toast(`Đã tạo tài khoản '${created.username}'`);
      } else if (accountModal.id !== undefined) {
        const updated = await api.adminUpdateAccount(accountModal.id, {
          displayName: accountModal.displayName.trim(),
          role: accountModal.role,
          branchId: accountModal.role === 'SuperAdmin' ? null : accountModal.branchId,
          isActive: accountModal.isActive,
          newPassword: accountModal.password.trim() || undefined,
        });
        toast(`Đã cập nhật tài khoản '${updated.username}'`);
      }
      setAccountModal(null);
      await loadAccounts();
    } catch (err) {
      if (!handleAuthError(err)) {
        setAccountError(err instanceof ApiError ? err.message : 'Không thể lưu tài khoản.');
      }
    } finally {
      setAccountBusy(false);
    }
  };

  const onToggleAccountActive = async (acc: AdminAccount) => {
    try {
      const updated = await api.adminUpdateAccount(acc.id, { isActive: !acc.isActive });
      toast(updated.isActive ? `Đã mở khóa '${acc.username}'` : `Đã khóa tài khoản '${acc.username}'`);
      await loadAccounts();
    } catch (err) {
      if (!handleAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể thay đổi trạng thái tài khoản.', 'error');
      }
    }
  };

  const onDeleteAccount = async (acc: AdminAccount) => {
    if (!window.confirm(`Xóa vĩnh viễn tài khoản '${acc.username}' (${acc.displayName})?`)) return;
    try {
      const res = await api.adminDeleteAccount(acc.id);
      toast(res.message);
      await loadAccounts();
    } catch (err) {
      if (!handleAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể xóa tài khoản.', 'error');
      }
    }
  };

  const onBranchDraftChange = (branchId: string, field: keyof BranchDraft, value: string) => {
    setBranchDrafts((prev) => ({
      ...prev,
      [branchId]: {
        ...(prev[branchId] ?? { name: '', shortName: '', address: '', phone: '', hours: '', capacity: '5', notificationEmail: '' }),
        [field]: value,
      },
    }));
  };

  const onSaveBranch = async (b: Branch) => {
    const draft = branchDrafts[b.id];
    if (!draft) return;
    const cap = Number(draft.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 50) {
      toast('Số giường phục vụ phải là số nguyên từ 1 đến 50.', 'error');
      return;
    }
    setSavingBranchId(b.id);
    try {
      const updated = await api.adminUpdateBranch(b.id, {
        name: draft.name,
        shortName: draft.shortName,
        address: draft.address,
        phone: draft.phone,
        hours: draft.hours,
        capacity: cap,
        notificationEmail: draft.notificationEmail.trim() || '',
      });
      await reloadCatalog();
      setBranchDrafts((prev) => ({
        ...prev,
        [b.id]: {
          name: updated.name,
          shortName: updated.shortName,
          address: updated.address,
          phone: updated.phone,
          hours: updated.hours,
          capacity: String(updated.capacity),
          notificationEmail: updated.notificationEmail ?? '',
        },
      }));
      await loadAccounts();
      toast(`Đã lưu cấu hình ${updated.name}`);
    } catch (err) {
      if (!handleAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể lưu cấu hình cơ sở.', 'error');
      }
    } finally {
      setSavingBranchId(null);
    }
  };

  const onSendConfirmationEmail = async (bookingId: string) => {
    setResendingMailId(bookingId);
    try {
      const res = await api.adminSendBookingConfirmationEmail(bookingId);
      toast(res.message, res.ok ? 'success' : 'error');
    } catch (err) {
      if (!handleAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể gửi email xác nhận.', 'error');
      }
    } finally {
      setResendingMailId(null);
    }
  };

  const filteredAccounts = useMemo(() => {
    if (accountScopeFilter === 'all') return accounts;
    if (accountScopeFilter === 'super') return accounts.filter((a) => a.role === 'SuperAdmin');
    return accounts.filter((a) => a.branchId === accountScopeFilter);
  }, [accounts, accountScopeFilter]);

  const accountCountsByScope = useMemo(() => {
    const map: Record<string, number> = { all: accounts.length, super: 0 };
    for (const b of branches) map[b.id] = 0;
    for (const a of accounts) {
      if (a.role === 'SuperAdmin') map.super = (map.super ?? 0) + 1;
      else if (a.branchId) map[a.branchId] = (map[a.branchId] ?? 0) + 1;
    }
    return map;
  }, [accounts, branches]);

  if (checkingAuth) {
    return (
      <section className="page-section">
        <div className="container">
          <p style={{ textAlign: 'center', opacity: 0.8 }}>Đang kiểm tra phiên đăng nhập...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="admin-login">
            <Logo style={{ width: 98, height: 78 }} />
            <h1 className="display gold-text section-title" style={{ fontSize: 34, marginTop: 10 }}>
              Đăng nhập quản trị
            </h1>
            <p className="admin-login__sub">
              Hỗ trợ tài khoản Quản trị tổng và tài khoản riêng từng cơ sở (Nghĩa Tân, Lĩnh Nam, Phú Đô).
            </p>
            <form className="bform" onSubmit={onLogin}>
              <div className="bform__field">
                <input
                  className="bform__input"
                  placeholder="Tên đăng nhập"
                  aria-label="Tên đăng nhập"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="bform__field">
                <input
                  className="bform__input"
                  type="password"
                  placeholder="Mật khẩu"
                  aria-label="Mật khẩu"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {loginError && (
                <p className="bform__error" role="alert">
                  {loginError}
                </p>
              )}
              <div className="bform__submit">
                <Button type="submit" size="lg" disabled={loggingIn} style={{ width: '100%' }}>
                  {loggingIn ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="container">
        <div className="admin-head">
          <div>
            <div className="admin-head__title-row">
              <h1 className="display gold-text section-title">Quản trị đơn đặt lịch</h1>
              <span
                className={`live-pill live-pill--${streamStatus}`}
                title="Tự động nhận đơn mới từ khách hàng theo thời gian thực qua SSE"
              >
                <i className="live-pill__dot" aria-hidden="true" />
                {streamStatus === 'live'
                  ? 'Nhận đơn trực tuyến'
                  : streamStatus === 'reconnecting'
                    ? 'Đang kết nối lại...'
                    : 'Đang kết nối...'}
              </span>
            </div>
            <div className="admin-head__meta">
              <span className={`scope-badge ${isSuperAdmin ? 'scope-badge--super' : 'scope-badge--branch'}`}>
                {isSuperAdmin ? 'Quản trị tổng · Tất cả cơ sở' : `Quản lý cơ sở · ${scopedBranchName}`}
              </span>
              <span className="admin-head__sub">
                <strong>{user.displayName}</strong> ({user.username})
              </span>
            </div>
          </div>
          <div className="toolbar__group">
            <button
              type="button"
              className={`btn btn--outline ${soundEnabled ? 'is-active-toggle' : ''}`}
              onClick={() => setSoundEnabled((v) => !v)}
              title="Bật hoặc tắt chuông báo khi có đơn mới từ khách hàng"
            >
              {soundEnabled ? 'Chuông báo: Bật' : 'Chuông báo: Tắt'}
            </button>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => {
                void loadAll();
                void loadArticles();
                if (isSuperAdmin) void loadAccounts();
              }}
              disabled={loading}
            >
              {loading ? 'Đang tải...' : 'Làm mới'}
            </button>
            <button type="button" className="btn btn--outline" onClick={() => setPwOpen(true)}>
              Đổi mật khẩu
            </button>
            <button type="button" className="btn btn--gold" onClick={onLogout}>
              Đăng xuất
            </button>
          </div>
        </div>

        <div className="admin-stats admin-stats--5">
          <div className="admin-stat admin-stat--accent">
            <strong>{summary.pending}</strong>
            <span>Đơn chờ xác nhận</span>
          </div>
          <div className="admin-stat">
            <strong>{summary.confirmed}</strong>
            <span>Đã xác nhận</span>
          </div>
          <div className="admin-stat">
            <strong>{summary.today}</strong>
            <span>Lịch hôm nay</span>
          </div>
          <div className="admin-stat">
            <strong>{summary.total}</strong>
            <span>Tổng đơn đặt</span>
          </div>
          <div className="admin-stat">
            <strong>{formatVnd(summary.revenue)}</strong>
            <span>Doanh thu dự kiến</span>
          </div>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="Phân khu quản trị">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookings'}
            className={`admin-tab ${activeTab === 'bookings' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            <span>Đơn đặt lịch</span>
            {summary.pending > 0 && <span className="admin-tab__count">{summary.pending}</span>}
            {newBookingIds.size > 0 && <span className="admin-tab__new">+{newBookingIds.size} mới</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'consultations'}
            className={`admin-tab ${activeTab === 'consultations' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('consultations')}
          >
            <span>Yêu cầu tư vấn</span>
            {summary.unhandledConsultations > 0 && (
              <span className="admin-tab__count">{summary.unhandledConsultations}</span>
            )}
            {newConsultIds.size > 0 && <span className="admin-tab__new">+{newConsultIds.size} mới</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'articles'}
            className={`admin-tab ${activeTab === 'articles' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('articles')}
          >
            <span>Bài viết Cẩm nang</span>
            <span className="admin-tab__count">{adminArticles.length}</span>
          </button>
          {isSuperAdmin && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'content'}
                className={`admin-tab ${activeTab === 'content' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('content')}
              >
                <span>Nội dung Website</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'config'}
                className={`admin-tab ${activeTab === 'config' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('config')}
              >
                <span>Cấu hình tài khoản & cơ sở</span>
                <span className="admin-tab__count">{accounts.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'email'}
                className={`admin-tab ${activeTab === 'email' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('email')}
              >
                <span>Cấu hình Mail</span>
              </button>
            </>
          )}
        </div>

        {/* ================= TAB 1: BOOKINGS ================= */}
        {activeTab === 'bookings' && (
          <div role="tabpanel" aria-label="Đơn đặt lịch">
            <div className="toolbar">
              <div className="toolbar__group">
                <input
                  className="input"
                  placeholder="Tìm mã, tên, SĐT..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Tìm kiếm"
                />
                <select
                  className="select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'all' | BookingStatus)}
                  aria-label="Trạng thái"
                >
                  <option value="all">Mọi trạng thái</option>
                  {Object.entries(statusLabel).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                {isSuperAdmin ? (
                  <select
                    className="select"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    aria-label="Cơ sở"
                  >
                    <option value="all">Mọi cơ sở</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="locked-branch-pill" aria-label="Phạm vi cơ sở cố định">
                    Phạm vi: {scopedBranchName}
                  </span>
                )}
                <input
                  className="input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  aria-label="Ngày"
                />
              </div>
              <div className="toolbar__group">
                {newBookingIds.size > 0 && (
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setNewBookingIds(new Set())}
                  >
                    Đánh dấu đã xem ({newBookingIds.size})
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--gold"
                  onClick={onExportCsv}
                  disabled={!bookings.length}
                >
                  Xuất CSV ({bookings.length})
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Khách hàng</th>
                    <th>Dịch vụ</th>
                    <th>Cơ sở</th>
                    <th>Lịch hẹn</th>
                    <th>Tạm tính</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.length === 0 && (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: 28 }}>
                        {loading ? 'Đang tải dữ liệu...' : 'Chưa có đơn đặt lịch nào phù hợp.'}
                      </td>
                    </tr>
                  )}
                  {bookings.map((b) => {
                    const isNew = newBookingIds.has(b.id);
                    return (
                      <tr key={b.id} className={isNew ? 'row--new' : undefined}>
                        <td>
                          <button
                            type="button"
                            className="code-link"
                            onClick={() => {
                              clearNewBookingMark(b.id);
                              setDetailBooking(b);
                            }}
                          >
                            {b.id}
                          </button>
                          {isNew && <span className="badge-new">MỚI</span>}
                          <br />
                          <small style={{ opacity: 0.72 }}>
                            {new Date(b.createdAt).toLocaleString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              day: '2-digit',
                              month: '2-digit',
                            })}
                          </small>
                        </td>
                        <td>
                          <strong>{b.name}</strong>
                          <br />
                          <small>
                            <a href={`tel:${b.phone}`} className="tel-link">
                              {b.phone}
                            </a>{' '}
                            · {b.people} người
                          </small>
                          {b.note && (
                            <>
                              <br />
                              <small className="note-preview">Ghi chú: {b.note}</small>
                            </>
                          )}
                        </td>
                        <td>
                          {findTreatment(b.serviceId)?.name ?? b.serviceId}
                          <br />
                          <small style={{ opacity: 0.72 }}>{b.duration} phút</small>
                        </td>
                        <td>{findBranch(b.branchId)?.shortName ?? b.branchId}</td>
                        <td>
                          <strong>{b.time}</strong>
                          <br />
                          <small>{formatDateVn(b.date)}</small>
                        </td>
                        <td>{formatVnd(b.total)}</td>
                        <td>
                          <span className={`status status--${b.status}`}>{statusLabel[b.status]}</span>
                        </td>
                        <td>
                          <div className="table-actions">
                            {b.status === 'pending' && (
                              <button
                                type="button"
                                className="btn btn--gold"
                                onClick={() => onUpdateStatus(b.id, 'confirmed')}
                              >
                                Xác nhận
                              </button>
                            )}
                            {b.status === 'confirmed' && (
                              <button
                                type="button"
                                className="btn btn--gold"
                                onClick={() => onUpdateStatus(b.id, 'completed')}
                              >
                                Hoàn thành
                              </button>
                            )}
                            {(b.status === 'pending' || b.status === 'confirmed') && (
                              <button
                                type="button"
                                className="btn btn--outline"
                                onClick={() => onUpdateStatus(b.id, 'cancelled')}
                              >
                                Hủy
                              </button>
                            )}
                            {b.email && (
                              <button
                                type="button"
                                className="btn btn--outline"
                                disabled={resendingMailId === b.id}
                                title={`Gửi email xác nhận tới ${b.email}`}
                                onClick={() => void onSendConfirmationEmail(b.id)}
                              >
                                {resendingMailId === b.id ? 'Đang gửi...' : 'Gửi mail'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn--outline"
                              onClick={() => {
                                clearNewBookingMark(b.id);
                                setDetailBooking(b);
                              }}
                            >
                              Chi tiết
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 2: CONSULTATIONS ================= */}
        {activeTab === 'consultations' && (
          <div role="tabpanel" aria-label="Yêu cầu tư vấn">
            <div className="admin-subhead">
              <p>
                Hiển thị các yêu cầu tư vấn{' '}
                {isSuperAdmin ? 'của toàn hệ thống.' : `gửi tới ${scopedBranchName} hoặc toàn hệ thống.`}
              </p>
              {newConsultIds.size > 0 && (
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setNewConsultIds(new Set())}
                >
                  Đánh dấu đã xem ({newConsultIds.size})
                </button>
              )}
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Khách hàng</th>
                    <th>Cơ sở</th>
                    <th>Quan tâm</th>
                    <th>Nội dung</th>
                    <th>Đã gọi lại</th>
                  </tr>
                </thead>
                <tbody>
                  {consultations.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 28 }}>
                        Chưa có yêu cầu tư vấn nào.
                      </td>
                    </tr>
                  )}
                  {consultations.map((c) => {
                    const isNew = newConsultIds.has(c.id);
                    return (
                      <tr key={c.id} className={isNew ? 'row--new' : undefined}>
                        <td>
                          {new Date(c.createdAt).toLocaleString('vi-VN')}
                          {isNew && (
                            <>
                              {' '}
                              <span className="badge-new">MỚI</span>
                            </>
                          )}
                        </td>
                        <td>
                          <strong>{c.name}</strong>
                          <br />
                          <small>
                            <a href={`tel:${c.phone}`} className="tel-link">
                              {c.phone}
                            </a>
                          </small>
                        </td>
                        <td>{c.branchId ? findBranch(c.branchId)?.shortName ?? c.branchId : 'Toàn hệ thống'}</td>
                        <td>{c.topic}</td>
                        <td>{c.message ?? '—'}</td>
                        <td>
                          <input
                            type="checkbox"
                            checked={c.handled}
                            aria-label={`Đã xử lý yêu cầu của ${c.name}`}
                            onChange={() => onToggleConsult(c.id, !c.handled)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 3: ARTICLES / CẨM NANG CMS ================= */}
        {activeTab === 'articles' && (
          <div role="tabpanel" aria-label="Bài viết Cẩm nang">
            <ArticleManager
              articles={adminArticles}
              loading={articlesLoading}
              defaultAuthor={user.displayName || 'Osaka Spa'}
              onRefresh={async () => {
                await Promise.all([loadArticles(), reloadCatalog()]);
              }}
              onAuthError={handleAuthError}
              toast={toast}
            />
          </div>
        )}

        {/* ================= TAB 4: SUPERADMIN WEBSITE CONTENT CMS ================= */}
        {activeTab === 'content' && isSuperAdmin && (
          <div role="tabpanel" aria-label="Nội dung Website">
            <WebsiteContentManager onAuthError={handleAuthError} toast={toast} />
          </div>
        )}

        {/* ================= TAB 5: SUPERADMIN ACCOUNT & BRANCH CONFIG ================= */}
        {activeTab === 'config' && isSuperAdmin && (
          <div role="tabpanel" aria-label="Cấu hình tài khoản và cơ sở" className="admin-config">
            <div className="admin-config__block">
              <div className="admin-config__head">
                <div>
                  <h2 className="display gold-text section-title" style={{ fontSize: 30 }}>
                    Phân quyền tài khoản theo cơ sở
                  </h2>
                  <p className="admin-head__sub">
                    Mỗi tài khoản cơ sở chỉ nhận và xử lý đơn đặt hàng thuộc đúng cơ sở được gán.
                  </p>
                </div>
                <Button arrow={false} onClick={openCreateAccount}>
                  + Thêm tài khoản
                </Button>
              </div>

              <div className="branch-chips" role="group" aria-label="Lọc tài khoản theo cơ sở">
                <button
                  type="button"
                  className={`branch-chip ${accountScopeFilter === 'all' ? 'is-active' : ''}`}
                  onClick={() => setAccountScopeFilter('all')}
                >
                  Tất cả ({accountCountsByScope.all ?? 0})
                </button>
                <button
                  type="button"
                  className={`branch-chip ${accountScopeFilter === 'super' ? 'is-active' : ''}`}
                  onClick={() => setAccountScopeFilter('super')}
                >
                  Quản trị tổng ({accountCountsByScope.super ?? 0})
                </button>
                {branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`branch-chip ${accountScopeFilter === b.id ? 'is-active' : ''}`}
                    onClick={() => setAccountScopeFilter(b.id)}
                  >
                    {b.shortName} ({accountCountsByScope[b.id] ?? 0})
                  </button>
                ))}
              </div>

              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tài khoản</th>
                      <th>Tên hiển thị</th>
                      <th>Vai trò</th>
                      <th>Cơ sở phụ trách</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAccounts.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>
                          {accountsLoading ? 'Đang tải danh sách tài khoản...' : 'Chưa có tài khoản trong nhóm này.'}
                        </td>
                      </tr>
                    )}
                    {filteredAccounts.map((acc) => {
                      const isSelf = acc.username.toLowerCase() === user.username.toLowerCase();
                      return (
                        <tr key={acc.id}>
                          <td>
                            <strong>{acc.username}</strong>
                            {isSelf && <span className="self-tag">Bạn</span>}
                          </td>
                          <td>{acc.displayName}</td>
                          <td>
                            <span
                              className={`role-pill ${
                                acc.role === 'SuperAdmin' ? 'role-pill--super' : 'role-pill--branch'
                              }`}
                            >
                              {acc.role === 'SuperAdmin' ? 'Quản trị tổng' : 'Quản lý cơ sở'}
                            </span>
                          </td>
                          <td>{acc.role === 'SuperAdmin' ? 'Toàn hệ thống' : acc.branchName ?? acc.branchId}</td>
                          <td>
                            <span className={`status ${acc.isActive ? 'status--confirmed' : 'status--cancelled'}`}>
                              {acc.isActive ? 'Hoạt động' : 'Đã khóa'}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button type="button" className="btn btn--outline" onClick={() => openEditAccount(acc)}>
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="btn btn--outline"
                                disabled={isSelf}
                                onClick={() => onToggleAccountActive(acc)}
                              >
                                {acc.isActive ? 'Khóa' : 'Mở khóa'}
                              </button>
                              <button
                                type="button"
                                className="btn btn--outline"
                                disabled={isSelf}
                                onClick={() => onDeleteAccount(acc)}
                              >
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-config__block">
              <div className="admin-config__head">
                <div>
                  <h2 className="display gold-text section-title" style={{ fontSize: 30 }}>
                    Cấu hình từng cơ sở
                  </h2>
                  <p className="admin-head__sub">
                    Điều chỉnh số giường phục vụ (công suất tối đa cùng khung giờ), hotline và địa chỉ cơ sở.
                  </p>
                </div>
              </div>

              <div className="branch-config-grid">
                {branches.map((b) => {
                  const draft = branchDrafts[b.id] ?? {
                    name: b.name,
                    shortName: b.shortName,
                    address: b.address,
                    phone: b.phone,
                    hours: b.hours,
                    capacity: String(b.capacity),
                    notificationEmail: b.notificationEmail ?? '',
                  };
                  const saving = savingBranchId === b.id;
                  return (
                    <form
                      key={b.id}
                      className="branch-config-card"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void onSaveBranch(b);
                      }}
                    >
                      <div className="branch-config-card__top">
                        <div>
                          <h3>{b.name}</h3>
                          <small>
                            Mã cơ sở: <code>{b.id}</code> · {accountCountsByScope[b.id] ?? 0} tài khoản
                          </small>
                        </div>
                        <button
                          type="button"
                          className="btn btn--outline btn--xs"
                          onClick={() => setAccountScopeFilter(b.id)}
                        >
                          Lọc TK
                        </button>
                      </div>

                      <div className="branch-config-card__fields">
                        <label className="cfg-field">
                          <span>Tên hiển thị</span>
                          <input
                            className="input"
                            value={draft.name}
                            onChange={(e) => onBranchDraftChange(b.id, 'name', e.target.value)}
                            required
                          />
                        </label>
                        <div className="cfg-row-2">
                          <label className="cfg-field">
                            <span>Tên ngắn</span>
                            <input
                              className="input"
                              value={draft.shortName}
                              onChange={(e) => onBranchDraftChange(b.id, 'shortName', e.target.value)}
                              required
                            />
                          </label>
                          <label className="cfg-field">
                            <span>Số giường (1–50)</span>
                            <input
                              className="input"
                              type="number"
                              min={1}
                              max={50}
                              value={draft.capacity}
                              onChange={(e) => onBranchDraftChange(b.id, 'capacity', e.target.value)}
                              required
                            />
                          </label>
                        </div>
                        <div className="cfg-row-2">
                          <label className="cfg-field">
                            <span>Hotline cơ sở</span>
                            <input
                              className="input"
                              value={draft.phone}
                              onChange={(e) => onBranchDraftChange(b.id, 'phone', e.target.value)}
                              required
                            />
                          </label>
                          <label className="cfg-field">
                            <span>Giờ mở cửa</span>
                            <input
                              className="input"
                              value={draft.hours}
                              onChange={(e) => onBranchDraftChange(b.id, 'hours', e.target.value)}
                              required
                            />
                          </label>
                        </div>
                        <label className="cfg-field">
                          <span>Địa chỉ</span>
                          <input
                            className="input"
                            value={draft.address}
                            onChange={(e) => onBranchDraftChange(b.id, 'address', e.target.value)}
                            required
                          />
                        </label>
                        <label className="cfg-field">
                          <span>Email nhận đơn của cơ sở</span>
                          <input
                            className="input"
                            type="email"
                            placeholder={`${b.id}@osakaspa.vn`}
                            value={draft.notificationEmail}
                            onChange={(e) => onBranchDraftChange(b.id, 'notificationEmail', e.target.value)}
                          />
                        </label>
                      </div>

                      <div className="branch-config-card__foot">
                        <Button type="submit" arrow={false} disabled={saving}>
                          {saving ? 'Đang lưu...' : 'Lưu cấu hình cơ sở'}
                        </Button>
                      </div>
                    </form>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 5: SUPERADMIN EMAIL CONFIG ================= */}
        {activeTab === 'email' && isSuperAdmin && (
          <div role="tabpanel" aria-label="Cấu hình Mail">
            <EmailConfigPanel
              onSavedCatalog={reloadCatalog}
              onAuthError={handleAuthError}
              toast={toast}
            />
          </div>
        )}
      </div>

      {/* ================= ORDER DETAIL MODAL ================= */}
      <Modal
        open={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        label="Chi tiết đơn đặt lịch"
        size="md"
      >
        {detailBooking && (
          <div className="bmodal">
            <h2 className="display gold-text bmodal__title" style={{ fontSize: 30 }}>
              Chi tiết đơn {detailBooking.id}
            </h2>
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <span className={`status status--${detailBooking.status}`}>
                {statusLabel[detailBooking.status]}
              </span>
            </div>
            <dl className="detail-grid">
              <div>
                <dt>Khách hàng</dt>
                <dd>{detailBooking.name}</dd>
              </div>
              <div>
                <dt>Số điện thoại</dt>
                <dd>
                  <a href={`tel:${detailBooking.phone}`} className="tel-link">
                    {detailBooking.phone}
                  </a>
                </dd>
              </div>
              {detailBooking.email && (
                <div>
                  <dt>Email</dt>
                  <dd>{detailBooking.email}</dd>
                </div>
              )}
              <div>
                <dt>Số lượng khách</dt>
                <dd>{detailBooking.people} người</dd>
              </div>
              <div>
                <dt>Cơ sở</dt>
                <dd>{findBranch(detailBooking.branchId)?.name ?? detailBooking.branchId}</dd>
              </div>
              <div>
                <dt>Dịch vụ</dt>
                <dd>
                  {findTreatment(detailBooking.serviceId)?.name ?? detailBooking.serviceId} ({detailBooking.duration}{' '}
                  phút)
                </dd>
              </div>
              <div>
                <dt>Thời gian hẹn</dt>
                <dd>
                  {detailBooking.time} · {weekdayVn(detailBooking.date)}, {formatDateVn(detailBooking.date)}
                </dd>
              </div>
              <div>
                <dt>Tổng tạm tính</dt>
                <dd style={{ color: 'var(--c-gold)', fontWeight: 700 }}>{formatVnd(detailBooking.total)}</dd>
              </div>
              <div>
                <dt>Thời điểm đặt</dt>
                <dd>{new Date(detailBooking.createdAt).toLocaleString('vi-VN')}</dd>
              </div>
              {detailBooking.note && (
                <div className="detail-grid__full">
                  <dt>Ghi chú khách hàng</dt>
                  <dd>{detailBooking.note}</dd>
                </div>
              )}
            </dl>

            <div className="detail-actions">
              {detailBooking.status === 'pending' && (
                <button
                  type="button"
                  className="btn btn--gold"
                  onClick={() => onUpdateStatus(detailBooking.id, 'confirmed')}
                >
                  Xác nhận đơn
                </button>
              )}
              {detailBooking.status === 'confirmed' && (
                <button
                  type="button"
                  className="btn btn--gold"
                  onClick={() => onUpdateStatus(detailBooking.id, 'completed')}
                >
                  Đánh dấu hoàn thành
                </button>
              )}
              {(detailBooking.status === 'pending' || detailBooking.status === 'confirmed') && (
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => onUpdateStatus(detailBooking.id, 'cancelled')}
                >
                  Hủy đơn
                </button>
              )}
              {detailBooking.email && (
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={resendingMailId === detailBooking.id}
                  onClick={() => void onSendConfirmationEmail(detailBooking.id)}
                >
                  {resendingMailId === detailBooking.id ? 'Đang gửi mail...' : 'Gửi mail xác nhận'}
                </button>
              )}
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => downloadIcs(detailBooking)}
              >
                Tải lịch (.ics)
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ================= CREATE / EDIT ACCOUNT MODAL ================= */}
      <Modal
        open={Boolean(accountModal)}
        onClose={() => setAccountModal(null)}
        label={accountModal?.mode === 'edit' ? 'Cập nhật tài khoản' : 'Tạo tài khoản cơ sở'}
        size="sm"
      >
        {accountModal && (
          <div className="bmodal">
            <h2 className="display gold-text bmodal__title" style={{ fontSize: 28 }}>
              {accountModal.mode === 'edit' ? `Sửa tài khoản: ${accountModal.username}` : 'Thêm tài khoản quản trị'}
            </h2>
            <form className="bform" onSubmit={onSaveAccount}>
              {accountModal.mode === 'create' && (
                <div className="bform__field">
                  <input
                    className="bform__input"
                    placeholder="Tên đăng nhập (VD: letan_nghiatan)*"
                    aria-label="Tên đăng nhập mới"
                    value={accountModal.username}
                    onChange={(e) => setAccountModal({ ...accountModal, username: e.target.value })}
                    required
                  />
                </div>
              )}
              <div className="bform__field">
                <input
                  className="bform__input"
                  placeholder="Tên hiển thị (VD: Lễ tân Nghĩa Tân)*"
                  aria-label="Tên hiển thị"
                  value={accountModal.displayName}
                  onChange={(e) => setAccountModal({ ...accountModal, displayName: e.target.value })}
                  required
                />
              </div>
              <div className="bform__field">
                <select
                  className="bform__input"
                  aria-label="Vai trò tài khoản"
                  value={accountModal.role}
                  onChange={(e) =>
                    setAccountModal({ ...accountModal, role: e.target.value as AdminRole })
                  }
                >
                  <option value="BranchAdmin">Quản lý cơ sở (BranchAdmin)</option>
                  <option value="SuperAdmin">Quản trị tổng (SuperAdmin)</option>
                </select>
              </div>
              {accountModal.role === 'BranchAdmin' && (
                <div className="bform__field">
                  <select
                    className="bform__input"
                    aria-label="Cơ sở phụ trách"
                    value={accountModal.branchId}
                    onChange={(e) => setAccountModal({ ...accountModal, branchId: e.target.value })}
                    required
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="bform__field">
                <input
                  className="bform__input"
                  type="password"
                  placeholder={
                    accountModal.mode === 'create'
                      ? 'Mật khẩu (tối thiểu 6 ký tự)*'
                      : 'Đặt lại mật khẩu mới (bỏ trống nếu giữ nguyên)'
                  }
                  aria-label="Mật khẩu tài khoản"
                  minLength={accountModal.mode === 'create' ? 6 : undefined}
                  value={accountModal.password}
                  onChange={(e) => setAccountModal({ ...accountModal, password: e.target.value })}
                  required={accountModal.mode === 'create'}
                />
              </div>
              {accountModal.mode === 'edit' && (
                <label className="cfg-check">
                  <input
                    type="checkbox"
                    checked={accountModal.isActive}
                    onChange={(e) => setAccountModal({ ...accountModal, isActive: e.target.checked })}
                  />
                  <span>Tài khoản đang hoạt động</span>
                </label>
              )}
              {accountError && (
                <p className="bform__error" role="alert">
                  {accountError}
                </p>
              )}
              <div className="bform__submit">
                <Button type="submit" size="lg" disabled={accountBusy}>
                  {accountBusy ? 'Đang lưu...' : accountModal.mode === 'create' ? 'Tạo tài khoản' : 'Lưu thay đổi'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* ================= CHANGE OWN PASSWORD MODAL ================= */}
      <Modal open={pwOpen} onClose={() => setPwOpen(false)} label="Đổi mật khẩu" size="sm">
        <div className="bmodal">
          <h2 className="display gold-text bmodal__title" style={{ fontSize: 30 }}>
            Đổi mật khẩu
          </h2>
          <form className="bform" onSubmit={onChangePassword}>
            <div className="bform__field">
              <input
                className="bform__input"
                type="password"
                placeholder="Mật khẩu hiện tại*"
                aria-label="Mật khẩu hiện tại"
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                required
              />
            </div>
            <div className="bform__field">
              <input
                className="bform__input"
                type="password"
                placeholder="Mật khẩu mới (tối thiểu 6 ký tự)*"
                aria-label="Mật khẩu mới"
                minLength={6}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                required
              />
            </div>
            <div className="bform__submit">
              <Button type="submit" size="lg" disabled={pwBusy}>
                {pwBusy ? 'Đang lưu...' : 'Cập nhật'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </section>
  );
}
