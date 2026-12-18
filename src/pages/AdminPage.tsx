import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  IconBell,
  IconBellOff,
  IconBuilding,
  IconCalendar,
  IconChevronDown,
  IconClock,
  IconExternal,
  IconHelp,
  IconHome,
  IconImage,
  IconInbox,
  IconMail,
  IconMenu,
  IconNewspaper,
  IconRefresh,
  IconSettings,
  IconSparkles,
  IconStar,
  IconTag,
  IconUser,
  IconUsers,
  IconWallet,
} from '../components/admin/AdminIcons';
import { ArticleManager } from '../components/admin/ArticleManager';
import { EmailConfigPanel } from '../components/admin/EmailConfigPanel';
import { MediaLibraryPanel, MediaPicker } from '../components/admin/MediaLibrary';
import { WebsiteContentManager, type CmsSubTab } from '../components/admin/WebsiteContentManager';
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
import { formatDateVn, formatPriceOrContact, formatVnd, toIsoDate, weekdayVn } from '../lib/format';
import { downloadIcs } from '../lib/ics';
import './pages.css';
import './admin.css';

type AdminSection =
  | 'overview'
  | 'bookings'
  | 'consultations'
  | 'articles'
  | 'media'
  | 'accounts'
  | 'branches'
  | 'email'
  | 'cms-pricing'
  | 'cms-promotions'
  | 'cms-testimonials'
  | 'cms-faqs'
  | 'cms-general'
  | 'cms-home'
  | 'cms-banners';

type SidebarGroupId = 'admin' | 'orders' | 'services' | 'articles' | 'marketing';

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
  image: string;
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
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

const CMS_SECTION_MAP: Partial<Record<AdminSection, CmsSubTab>> = {
  'cms-pricing': 'pricing',
  'cms-promotions': 'promotions',
  'cms-testimonials': 'testimonials',
  'cms-faqs': 'faqs',
  'cms-general': 'general',
  'cms-home': 'home',
  'cms-banners': 'banners',
};

const SECTION_META: Record<AdminSection, { title: string; subtitle: string; icon: ReactNode }> = {
  overview: {
    title: 'Tổng quan',
    subtitle: 'Theo dõi nhanh đơn đặt lịch, nội dung website và hoạt động toàn hệ thống Osaka Spa',
    icon: <IconHome size={22} />,
  },
  bookings: {
    title: 'Đơn đặt lịch',
    subtitle: 'Nhận và xử lý đơn đặt lịch khách hàng theo thời gian thực',
    icon: <IconCalendar size={22} />,
  },
  consultations: {
    title: 'Yêu cầu tư vấn',
    subtitle: 'Danh sách khách hàng đăng ký nhận tư vấn liệu trình',
    icon: <IconInbox size={22} />,
  },
  articles: {
    title: 'Quản lý bài viết Cẩm nang',
    subtitle: 'Viết bài mới, chỉnh sửa Heading 1 / Heading 2 và cập nhật tức thì lên Cẩm nang làm đẹp',
    icon: <IconNewspaper size={22} />,
  },
  media: {
    title: 'Thư viện ảnh (Media Library)',
    subtitle: 'Tải ảnh từ thiết bị, quản lý kho ảnh Osaka Spa và sử dụng lại ở mọi mục trên website',
    icon: <IconImage size={22} />,
  },
  accounts: {
    title: 'Quản lý tài khoản quản trị',
    subtitle: 'Tạo và phân quyền tài khoản Quản trị tổng hoặc tài khoản riêng từng cơ sở',
    icon: <IconUsers size={22} />,
  },
  branches: {
    title: 'Cấu hình từng cơ sở',
    subtitle: 'Điều chỉnh số giường phục vụ, hotline, địa chỉ và email nhận đơn từng chi nhánh',
    icon: <IconBuilding size={22} />,
  },
  email: {
    title: 'Cấu hình Mail',
    subtitle: 'Thiết lập gửi email xác nhận đơn đặt lịch tự động cho khách hàng và chi nhánh',
    icon: <IconMail size={22} />,
  },
  'cms-pricing': {
    title: 'Dịch vụ & Bảng giá',
    subtitle: 'Quản lý nhóm dịch vụ chính và danh sách các gói liệu trình, giá bán, thời lượng',
    icon: <IconSparkles size={22} />,
  },
  'cms-promotions': {
    title: 'Chương trình ưu đãi',
    subtitle: 'Tạo và cập nhật khuyến mãi hiển thị trên trang chủ và bảng giá',
    icon: <IconTag size={22} />,
  },
  'cms-testimonials': {
    title: 'Đánh giá khách hàng',
    subtitle: 'Quản lý cảm nhận và xếp hạng sao từ khách hàng thực tế',
    icon: <IconStar size={22} />,
  },
  'cms-faqs': {
    title: 'Câu hỏi thường gặp (FAQ)',
    subtitle: 'Biên tập câu hỏi và lời giải đáp hiển thị ở trang chủ và trang liên hệ',
    icon: <IconHelp size={22} />,
  },
  'cms-general': {
    title: 'Thông tin chung & Mạng xã hội',
    subtitle: 'Cập nhật tên thương hiệu, hotline, email, giờ mở cửa và liên kết Facebook / Messenger / TikTok',
    icon: <IconSettings size={22} />,
  },
  'cms-home': {
    title: 'Trang chủ (Triết lý & Con số)',
    subtitle: 'Chỉnh sửa mục Triết lý Osaka Spa và các con số ấn tượng hiển thị ngoài trang chủ',
    icon: <IconHome size={22} />,
  },
  'cms-banners': {
    title: 'Banner & Hình ảnh cơ sở',
    subtitle: 'Thay đổi banner trượt trang chủ, ảnh đại diện từng chi nhánh, bộ ảnh không gian và banner các trang con',
    icon: <IconImage size={22} />,
  },
};

export default function AdminPage() {
  useDocumentTitle('Quản trị Osaka Spa');
  const { toast } = useUI();
  const {
    branches,
    services,
    treatments,
    promotions,
    testimonials,
    homeFaqs,
    findTreatment,
    findBranch,
    reloadCatalog,
  } = useCatalog();

  const [user, setUser] = useState<AdminUser | null>(() => (getAdminToken() ? getSavedAdminUser() : null));
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getAdminToken()));

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Shell & Sidebar navigation state
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<SidebarGroupId, boolean>>({
    admin: true,
    orders: true,
    services: true,
    articles: true,
    marketing: true,
  });
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);

  // Trigger signals for sidebar "Thêm mới ..." shortcuts
  const [articleCreateSeq, setArticleCreateSeq] = useState(0);
  const [articleListSeq, setArticleListSeq] = useState(0);
  const [articleSubMode, setArticleSubMode] = useState<'list' | 'create'>('list');
  const [cmsCreateAction, setCmsCreateAction] = useState<{
    kind: 'treatment' | 'promotion' | 'testimonial' | 'faq';
    seq: number;
  } | null>(null);

  // Realtime state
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
  const [accountScopeFilter, setAccountScopeFilter] = useState<string>('all');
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

  const userMenuRef = useRef<HTMLDivElement>(null);
  const inboxMenuRef = useRef<HTMLDivElement>(null);

  const isSuperAdmin = user?.role === 'SuperAdmin';
  const scopedBranchName =
    user?.branchName ?? (user?.branchId ? findBranch(user.branchId)?.name : null) ?? user?.branchId ?? '';

  // Close topbar popovers on outside click / Escape
  useEffect(() => {
    if (!userMenuOpen && !inboxOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (inboxOpen && inboxMenuRef.current && !inboxMenuRef.current.contains(target)) {
        setInboxOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setInboxOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [userMenuOpen, inboxOpen]);

  const navigate = (next: AdminSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    setInboxOpen(false);
    setUserMenuOpen(false);
  };

  const toggleGroup = (id: SidebarGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetSessionUi = useCallback(() => {
    setSection('overview');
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
    setUserMenuOpen(false);
    setInboxOpen(false);
    setMobileMenuOpen(false);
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
          image: b.image,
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

  // Load branch accounts when SuperAdmin logs in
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

  // Refs for SSE callback
  const loadAllRef = useRef(loadAll);
  loadAllRef.current = loadAll;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const findBranchRef = useRef(findBranch);
  findBranchRef.current = findBranch;
  const filtersRef = useRef({ status, branch, date, q, isSuperAdmin });
  filtersRef.current = { status, branch, date, q, isSuperAdmin };

  // Real-time SSE subscription for incoming customer bookings & consultations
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
        ...(prev[branchId] ?? {
          name: '',
          shortName: '',
          address: '',
          phone: '',
          hours: '',
          capacity: '5',
          notificationEmail: '',
          image: '',
        }),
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
        image: draft.image.trim() || b.image,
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
          image: updated.image,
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

  const inboxCount = summary.pending + summary.unhandledConsultations;
  const activeCmsSubTab = CMS_SECTION_MAP[section];
  const currentMeta = SECTION_META[section];

  const handleSidebarToggle = () => {
    if (window.innerWidth <= 960) {
      setMobileMenuOpen((v) => !v);
    } else {
      setSidebarCollapsed((v) => !v);
    }
  };

  const handleRefreshAll = () => {
    void loadAll();
    void loadArticles();
    void reloadCatalog();
    if (isSuperAdmin) void loadAccounts();
  };

  const triggerCmsCreate = (targetSection: AdminSection, kind: 'treatment' | 'promotion' | 'testimonial' | 'faq') => {
    navigate(targetSection);
    setCmsCreateAction((prev) => ({ kind, seq: (prev?.seq ?? 0) + 1 }));
  };

  if (checkingAuth) {
    return (
      <div className="admin-login-screen">
        <Logo style={{ width: 92, height: 74 }} />
        <p style={{ marginTop: 16, opacity: 0.85 }}>Đang kiểm tra phiên đăng nhập...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-login-screen">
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
        <Link to="/" className="admin-login-screen__back">
          ← Quay lại trang chủ Osaka Spa
        </Link>
      </div>
    );
  }

  const renderBookingsRows = (rows: Booking[]) =>
    rows.map((b) => {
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
            <strong>{b.time || 'Linh hoạt'}</strong>
            <br />
            <small>{formatDateVn(b.date)}</small>
          </td>
          <td>{formatPriceOrContact(b.total)}</td>
          <td>
            <span className={`status status--${b.status}`}>{statusLabel[b.status]}</span>
          </td>
          <td>
            <div className="table-actions">
              {b.status === 'pending' && (
                <button type="button" className="btn btn--gold" onClick={() => onUpdateStatus(b.id, 'confirmed')}>
                  Xác nhận
                </button>
              )}
              {b.status === 'confirmed' && (
                <button type="button" className="btn btn--gold" onClick={() => onUpdateStatus(b.id, 'completed')}>
                  Hoàn thành
                </button>
              )}
              {(b.status === 'pending' || b.status === 'confirmed') && (
                <button type="button" className="btn btn--outline" onClick={() => onUpdateStatus(b.id, 'cancelled')}>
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
    });

  return (
    <div
      className={`admin-shell ${sidebarCollapsed ? 'is-collapsed' : ''} ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
    >
      {/* ================= TOP HEADER BAR ================= */}
      <header className="adm-topbar">
        <div className="adm-topbar__left">
          <button
            type="button"
            className="adm-brand"
            onClick={() => navigate('overview')}
            title="Về Tổng quan website"
          >
            <Logo className="adm-brand__logo" />
            <span className="adm-brand__text">
              <strong>OSAKA SPA</strong>
              <small>Hệ thống quản trị</small>
            </span>
          </button>

          <button
            type="button"
            className="adm-burger"
            onClick={handleSidebarToggle}
            aria-label="Thu gọn hoặc mở rộng menu điều hướng"
            aria-expanded={mobileMenuOpen || !sidebarCollapsed}
          >
            <IconMenu size={22} />
          </button>

          <Link to="/" target="_blank" rel="noreferrer" className="adm-topbar__site-link" title="Mở trang web ngoài">
            <IconExternal size={14} />
            <span>Xem website</span>
          </Link>
        </div>

        <div className="adm-topbar__right">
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

          <button
            type="button"
            className={`adm-icon-btn ${soundEnabled ? '' : 'is-muted'}`}
            onClick={() => setSoundEnabled((v) => !v)}
            title={soundEnabled ? 'Chuông báo đơn mới: Đang bật' : 'Chuông báo đơn mới: Đang tắt'}
            aria-label={soundEnabled ? 'Tắt chuông báo' : 'Bật chuông báo'}
          >
            {soundEnabled ? <IconBell size={18} /> : <IconBellOff size={18} />}
          </button>

          <button
            type="button"
            className="adm-icon-btn"
            onClick={handleRefreshAll}
            disabled={loading}
            title="Làm mới dữ liệu"
            aria-label="Làm mới dữ liệu"
          >
            <IconRefresh size={18} />
          </button>

          <div className="adm-user-wrap" ref={userMenuRef}>
            <button
              type="button"
              className="adm-user-btn"
              onClick={() => setUserMenuOpen((v) => !v)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
            >
              <span className="adm-user-btn__meta">
                <strong>{user.username}</strong>
                <small>{isSuperAdmin ? 'Quản trị viên' : scopedBranchName}</small>
              </span>
              <span className="adm-user-btn__avatar" aria-hidden="true">
                <IconUser size={19} />
              </span>
            </button>

            {userMenuOpen && (
              <div className="adm-user-menu" role="menu">
                <div className="adm-user-menu__head">
                  <strong>{user.displayName}</strong>
                  <small>{isSuperAdmin ? 'Quản trị tổng · Tất cả cơ sở' : `Quản lý cơ sở · ${scopedBranchName}`}</small>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className="adm-user-menu__item"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setPwOpen(true);
                  }}
                >
                  Đổi mật khẩu
                </button>
                <Link
                  to="/"
                  role="menuitem"
                  className="adm-user-menu__item"
                  onClick={() => setUserMenuOpen(false)}
                >
                  Quay lại website
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="adm-user-menu__item adm-user-menu__item--danger"
                  onClick={onLogout}
                >
                  Đăng xuất
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ================= WORKSPACE BODY ================= */}
      <div className="adm-body">
        <div
          className="adm-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />

        {/* ================= LEFT ACCORDION SIDEBAR ================= */}
        <aside className="adm-sidebar" aria-label="Menu quản trị">
          <button
            type="button"
            className={`adm-nav-overview ${section === 'overview' ? 'is-active' : ''}`}
            onClick={() => navigate('overview')}
          >
            <span>TỔNG QUAN WEBSITE</span>
          </button>

          {/* Group 1: ADMIN */}
          <div className={`adm-group ${openGroups.admin ? 'is-open' : ''}`}>
            <button
              type="button"
              className="adm-group__head"
              aria-expanded={openGroups.admin}
              onClick={() => toggleGroup('admin')}
            >
              <span>ADMIN</span>
              <span className="adm-group__chev">
                <IconChevronDown size={15} />
              </span>
            </button>
            {openGroups.admin && (
              <ul className="adm-group__list">
                <li>
                  <button
                    type="button"
                    className="adm-subitem"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setPwOpen(true);
                    }}
                  >
                    <span>Đổi mật khẩu</span>
                  </button>
                </li>
                {isSuperAdmin && (
                  <>
                    <li>
                      <button
                        type="button"
                        className={`adm-subitem ${section === 'accounts' ? 'is-active' : ''}`}
                        onClick={() => navigate('accounts')}
                      >
                        <span>Quản lý admin</span>
                        <span className="adm-badge">{accounts.length}</span>
                      </button>
                      <ul className="adm-sublist">
                        <li>
                          <button
                            type="button"
                            className="adm-subitem adm-subitem--lv2"
                            onClick={() => {
                              navigate('accounts');
                              openCreateAccount();
                            }}
                          >
                            <span className="adm-lv2-plus" aria-hidden="true">+</span>
                            <span>Thêm tài khoản</span>
                          </button>
                        </li>
                      </ul>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`adm-subitem ${section === 'branches' ? 'is-active' : ''}`}
                        onClick={() => navigate('branches')}
                      >
                        <span>Cấu hình cơ sở</span>
                        <span className="adm-badge">{branches.length}</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`adm-subitem ${section === 'cms-general' ? 'is-active' : ''}`}
                        onClick={() => navigate('cms-general')}
                      >
                        <span>Thông tin chung</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`adm-subitem ${section === 'email' ? 'is-active' : ''}`}
                        onClick={() => navigate('email')}
                      >
                        <span>Cấu hình Mail</span>
                      </button>
                    </li>
                  </>
                )}
                <li>
                  <button type="button" className="adm-subitem" onClick={onLogout}>
                    <span>Đăng xuất</span>
                  </button>
                </li>
              </ul>
            )}
          </div>

          {/* Group 2: QUẢN LÝ ĐẶT LỊCH */}
          <div className={`adm-group ${openGroups.orders ? 'is-open' : ''}`}>
            <button
              type="button"
              className="adm-group__head"
              aria-expanded={openGroups.orders}
              onClick={() => toggleGroup('orders')}
            >
              <span>QUẢN LÝ ĐẶT LỊCH</span>
              <span className="adm-group__chev">
                <IconChevronDown size={15} />
              </span>
            </button>
            {openGroups.orders && (
              <ul className="adm-group__list">
                <li>
                  <button
                    type="button"
                    className={`adm-subitem ${section === 'bookings' ? 'is-active' : ''}`}
                    onClick={() => navigate('bookings')}
                  >
                    <span>Đơn đặt lịch</span>
                    <span className="adm-subitem__badges">
                      {summary.pending > 0 && <span className="adm-badge adm-badge--warn">{summary.pending}</span>}
                      {newBookingIds.size > 0 && <span className="adm-badge adm-badge--new">+{newBookingIds.size}</span>}
                    </span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`adm-subitem ${section === 'consultations' ? 'is-active' : ''}`}
                    onClick={() => navigate('consultations')}
                  >
                    <span>Yêu cầu tư vấn</span>
                    <span className="adm-subitem__badges">
                      {summary.unhandledConsultations > 0 && (
                        <span className="adm-badge adm-badge--warn">{summary.unhandledConsultations}</span>
                      )}
                      {newConsultIds.size > 0 && <span className="adm-badge adm-badge--new">+{newConsultIds.size}</span>}
                    </span>
                  </button>
                </li>
              </ul>
            )}
          </div>

          {/* Group 3: QUẢN LÝ DỊCH VỤ (SuperAdmin only) */}
          {isSuperAdmin && (
            <div className={`adm-group ${openGroups.services ? 'is-open' : ''}`}>
              <button
                type="button"
                className="adm-group__head"
                aria-expanded={openGroups.services}
                onClick={() => toggleGroup('services')}
              >
                <span>QUẢN LÝ DỊCH VỤ</span>
                <span className="adm-group__chev">
                  <IconChevronDown size={15} />
                </span>
              </button>
              {openGroups.services && (
                <ul className="adm-group__list">
                  <li>
                    <button
                      type="button"
                      className={`adm-subitem ${section === 'cms-pricing' ? 'is-active' : ''}`}
                      onClick={() => navigate('cms-pricing')}
                    >
                      <span>Danh sách dịch vụ</span>
                      <span className="adm-badge">{treatments.length}</span>
                    </button>
                    <ul className="adm-sublist">
                      <li>
                        <button
                          type="button"
                          className="adm-subitem adm-subitem--lv2"
                          onClick={() => triggerCmsCreate('cms-pricing', 'treatment')}
                        >
                          <span className="adm-lv2-plus" aria-hidden="true">+</span>
                          <span>Thêm mới dịch vụ</span>
                        </button>
                      </li>
                    </ul>
                  </li>
                  <li>
                    <button
                      type="button"
                      className={`adm-subitem ${section === 'cms-home' ? 'is-active' : ''}`}
                      onClick={() => navigate('cms-home')}
                    >
                      <span>Triết lý &amp; Con số</span>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className={`adm-subitem ${section === 'cms-banners' ? 'is-active' : ''}`}
                      onClick={() => navigate('cms-banners')}
                    >
                      <span>Banner &amp; Ảnh cơ sở</span>
                    </button>
                  </li>
                </ul>
              )}
            </div>
          )}

          {/* Group 4: QUẢN LÝ BÀI VIẾT */}
          <div className={`adm-group ${openGroups.articles ? 'is-open' : ''}`}>
            <button
              type="button"
              className="adm-group__head"
              aria-expanded={openGroups.articles}
              onClick={() => toggleGroup('articles')}
            >
              <span>QUẢN LÝ BÀI VIẾT</span>
              <span className="adm-group__chev">
                <IconChevronDown size={15} />
              </span>
            </button>
            {openGroups.articles && (
              <ul className="adm-group__list">
                <li>
                  <button
                    type="button"
                    className={`adm-subitem ${section === 'articles' && articleSubMode === 'list' ? 'is-active' : ''}`}
                    onClick={() => {
                      setArticleSubMode('list');
                      navigate('articles');
                      setArticleListSeq((n) => n + 1);
                    }}
                  >
                    <span>Danh sách bài viết</span>
                    <span className="adm-badge">{adminArticles.length}</span>
                  </button>
                  <ul className="adm-sublist">
                    <li>
                      <button
                        type="button"
                        className={`adm-subitem adm-subitem--lv2 ${section === 'articles' && articleSubMode === 'create' ? 'is-active' : ''}`}
                        onClick={() => {
                          setArticleSubMode('create');
                          navigate('articles');
                          setArticleCreateSeq((n) => n + 1);
                        }}
                      >
                        <span className="adm-lv2-plus" aria-hidden="true">+</span>
                        <span>Thêm mới bài viết</span>
                      </button>
                    </li>
                  </ul>
                </li>
                <li>
                  <button
                    type="button"
                    className={`adm-subitem ${section === 'media' ? 'is-active' : ''}`}
                    onClick={() => navigate('media')}
                  >
                    <span>Thư viện ảnh (Media)</span>
                  </button>
                </li>
              </ul>
            )}
          </div>

          {/* Group 5: QUẢN LÝ ƯU ĐÃI & ĐÁNH GIÁ (SuperAdmin only) */}
          {isSuperAdmin && (
            <div className={`adm-group ${openGroups.marketing ? 'is-open' : ''}`}>
              <button
                type="button"
                className="adm-group__head"
                aria-expanded={openGroups.marketing}
                onClick={() => toggleGroup('marketing')}
              >
                <span>ƯU ĐÃI &amp; ĐÁNH GIÁ</span>
                <span className="adm-group__chev">
                  <IconChevronDown size={15} />
                </span>
              </button>
              {openGroups.marketing && (
                <ul className="adm-group__list">
                  <li>
                    <button
                      type="button"
                      className={`adm-subitem ${section === 'cms-promotions' ? 'is-active' : ''}`}
                      onClick={() => navigate('cms-promotions')}
                    >
                      <span>Danh sách ưu đãi</span>
                      <span className="adm-badge">{promotions.length}</span>
                    </button>
                    <ul className="adm-sublist">
                      <li>
                        <button
                          type="button"
                          className="adm-subitem adm-subitem--lv2"
                          onClick={() => triggerCmsCreate('cms-promotions', 'promotion')}
                        >
                          <span className="adm-lv2-plus" aria-hidden="true">+</span>
                          <span>Thêm mới ưu đãi</span>
                        </button>
                      </li>
                    </ul>
                  </li>
                  <li>
                    <button
                      type="button"
                      className={`adm-subitem ${section === 'cms-testimonials' ? 'is-active' : ''}`}
                      onClick={() => navigate('cms-testimonials')}
                    >
                      <span>Đánh giá khách hàng</span>
                      <span className="adm-badge">{testimonials.length}</span>
                    </button>
                    <ul className="adm-sublist">
                      <li>
                        <button
                          type="button"
                          className="adm-subitem adm-subitem--lv2"
                          onClick={() => triggerCmsCreate('cms-testimonials', 'testimonial')}
                        >
                          <span className="adm-lv2-plus" aria-hidden="true">+</span>
                          <span>Thêm mới đánh giá</span>
                        </button>
                      </li>
                    </ul>
                  </li>
                  <li>
                    <button
                      type="button"
                      className={`adm-subitem ${section === 'cms-faqs' ? 'is-active' : ''}`}
                      onClick={() => navigate('cms-faqs')}
                    >
                      <span>Câu hỏi thường gặp</span>
                      <span className="adm-badge">{homeFaqs.length}</span>
                    </button>
                    <ul className="adm-sublist">
                      <li>
                        <button
                          type="button"
                          className="adm-subitem adm-subitem--lv2"
                          onClick={() => triggerCmsCreate('cms-faqs', 'faq')}
                        >
                          <span className="adm-lv2-plus" aria-hidden="true">+</span>
                          <span>Thêm mới câu hỏi</span>
                        </button>
                      </li>
                    </ul>
                  </li>
                </ul>
              )}
            </div>
          )}
        </aside>

        {/* ================= MAIN WORKSPACE AREA ================= */}
        <section className="adm-main">
          {/* Page Header Banner Card */}
          <div className="adm-page-bar">
            <div className="adm-page-bar__left">
              <span className="adm-page-bar__icon" aria-hidden="true">
                {currentMeta.icon}
              </span>
              <div>
                <h1 className="adm-page-bar__title">{currentMeta.title}</h1>
                <div className="adm-page-bar__sub">
                  <span className={`scope-badge ${isSuperAdmin ? 'scope-badge--super' : 'scope-badge--branch'}`}>
                    {isSuperAdmin ? 'Quản trị tổng · Tất cả cơ sở' : `Quản lý cơ sở · ${scopedBranchName}`}
                  </span>
                  <span>{currentMeta.subtitle}</span>
                </div>
              </div>
            </div>

            <div className="adm-page-bar__right">
              <div className="adm-inbox-wrap" ref={inboxMenuRef}>
                <button
                  type="button"
                  className="adm-inbox-btn"
                  onClick={() => setInboxOpen((v) => !v)}
                  aria-expanded={inboxOpen}
                  aria-haspopup="menu"
                >
                  <IconInbox size={17} />
                  <span>Hòm thư</span>
                  {inboxCount > 0 && <span className="adm-inbox-btn__dot">{inboxCount}</span>}
                  <IconChevronDown size={14} />
                </button>

                {inboxOpen && (
                  <div className="adm-inbox-menu" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      className="adm-inbox-item"
                      onClick={() => {
                        setStatus('pending');
                        navigate('bookings');
                      }}
                    >
                      <span>
                        <strong>Đơn chờ xác nhận</strong>
                        <small>Xem các lịch hẹn mới chưa xử lý</small>
                      </span>
                      <span className="adm-badge adm-badge--warn">{summary.pending}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="adm-inbox-item"
                      onClick={() => navigate('consultations')}
                    >
                      <span>
                        <strong>Yêu cầu tư vấn</strong>
                        <small>Khách hàng cần gọi lại tư vấn</small>
                      </span>
                      <span className="adm-badge adm-badge--warn">{summary.unhandledConsultations}</span>
                    </button>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        className="adm-inbox-item"
                        onClick={() => navigate('email')}
                      >
                        <span>
                          <strong>Cấu hình &amp; Lịch sử Mail</strong>
                          <small>SMTP, Gmail Relay &amp; nhật ký gửi</small>
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ================= SECTION: OVERVIEW DASHBOARD ================= */}
          {section === 'overview' && (
            <>
              <div className="adm-kpi-grid">
                {isSuperAdmin ? (
                  <>
                    <button type="button" className="adm-kpi" onClick={() => navigate('accounts')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--cyan">
                          <IconUser size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Quản trị viên</span>
                          <strong className="adm-kpi__value">{accounts.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>Phân quyền trên {branches.length} cơ sở</span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('cms-pricing')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--emerald">
                          <IconSparkles size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Dịch vụ &amp; Liệu trình</span>
                          <strong className="adm-kpi__value">{treatments.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>{services.length} nhóm dịch vụ · Cập nhật mới nhất</span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('bookings')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--crimson">
                          <IconCalendar size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Đơn đặt lịch</span>
                          <strong className="adm-kpi__value">{summary.total}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>
                          {summary.pending} chờ xác nhận · {summary.today} lịch hôm nay
                        </span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('cms-promotions')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--amber">
                          <IconTag size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Chương trình ưu đãi</span>
                          <strong className="adm-kpi__value">{promotions.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>Cập nhật liên tục</span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('consultations')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--navy">
                          <IconInbox size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Yêu cầu tư vấn</span>
                          <strong className="adm-kpi__value">{consultations.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>{summary.unhandledConsultations} yêu cầu chưa gọi lại</span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('articles')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--rose">
                          <IconNewspaper size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Bài viết Cẩm nang</span>
                          <strong className="adm-kpi__value">{adminArticles.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>Tin tức &amp; cẩm nang mới nhất</span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('cms-testimonials')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--gold">
                          <IconStar size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Đánh giá &amp; FAQ</span>
                          <strong className="adm-kpi__value">{testimonials.length + homeFaqs.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>
                          {testimonials.length} đánh giá · {homeFaqs.length} câu hỏi FAQ
                        </span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('bookings')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--violet">
                          <IconWallet size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Doanh thu dự kiến</span>
                          <strong className="adm-kpi__value adm-kpi__value--sm">{formatVnd(summary.revenue)}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>{summary.confirmed} đơn đã xác nhận</span>
                      </div>
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="adm-kpi" onClick={() => navigate('bookings')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--crimson">
                          <IconCalendar size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Đơn chờ xác nhận</span>
                          <strong className="adm-kpi__value">{summary.pending}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>Phạm vi: {scopedBranchName}</span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('bookings')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--emerald">
                          <IconWallet size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Lịch hôm nay</span>
                          <strong className="adm-kpi__value">{summary.today}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>
                          Tổng {summary.total} đơn · {formatVnd(summary.revenue)}
                        </span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('consultations')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--navy">
                          <IconInbox size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Yêu cầu tư vấn</span>
                          <strong className="adm-kpi__value">{consultations.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>{summary.unhandledConsultations} yêu cầu chưa gọi lại</span>
                      </div>
                    </button>

                    <button type="button" className="adm-kpi" onClick={() => navigate('articles')}>
                      <div className="adm-kpi__top">
                        <span className="adm-kpi__icon adm-kpi__icon--rose">
                          <IconNewspaper size={26} />
                        </span>
                        <div className="adm-kpi__stat">
                          <span className="adm-kpi__label">Bài viết Cẩm nang</span>
                          <strong className="adm-kpi__value">{adminArticles.length}</strong>
                        </div>
                      </div>
                      <div className="adm-kpi__foot">
                        <IconClock size={14} />
                        <span>Cập nhật mới nhất</span>
                      </div>
                    </button>
                  </>
                )}
              </div>

              {/* Recent bookings live table right on Overview */}
              <div className="adm-panel">
                <div className="adm-panel__head">
                  <h2>Đơn đặt lịch gần đây</h2>
                  <button type="button" className="adm-panel__link" onClick={() => navigate('bookings')}>
                    Xem tất cả đơn đặt lịch ({summary.total}) →
                  </button>
                </div>
                {!isSuperAdmin && (
                  <p style={{ marginBottom: 12 }}>
                    <span className="locked-branch-pill" aria-label="Phạm vi cơ sở cố định">
                      Phạm vi: {scopedBranchName}
                    </span>
                  </p>
                )}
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
                      {bookings.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>
                            {loading ? 'Đang tải dữ liệu...' : 'Chưa có đơn đặt lịch nào.'}
                          </td>
                        </tr>
                      ) : (
                        renderBookingsRows(bookings.slice(0, 6))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ================= SECTION: BOOKINGS ================= */}
          {section === 'bookings' && (
            <div className="adm-panel">
              <div className="adm-mini-stats">
                <div className="adm-mini-stat adm-mini-stat--accent">
                  <strong>{summary.pending}</strong>
                  <span>Chờ xác nhận</span>
                </div>
                <div className="adm-mini-stat">
                  <strong>{summary.confirmed}</strong>
                  <span>Đã xác nhận</span>
                </div>
                <div className="adm-mini-stat">
                  <strong>{summary.today}</strong>
                  <span>Lịch hôm nay</span>
                </div>
                <div className="adm-mini-stat">
                  <strong>{formatVnd(summary.revenue)}</strong>
                  <span>Doanh thu dự kiến</span>
                </div>
              </div>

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
                    {bookings.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: 28 }}>
                          {loading ? 'Đang tải dữ liệu...' : 'Chưa có đơn đặt lịch nào phù hợp.'}
                        </td>
                      </tr>
                    ) : (
                      renderBookingsRows(bookings)
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= SECTION: CONSULTATIONS ================= */}
          {section === 'consultations' && (
            <div className="adm-panel">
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

          {/* ================= SECTION: ARTICLES / CẨM NANG CMS ================= */}
          {section === 'articles' && (
            <div className="adm-panel">
              <ArticleManager
                articles={adminArticles}
                loading={articlesLoading}
                defaultAuthor={user.displayName || 'Osaka Spa'}
                createSignal={articleCreateSeq}
                listSignal={articleListSeq}
                onRefresh={async () => {
                  await Promise.all([loadArticles(), reloadCatalog()]);
                }}
                onAuthError={handleAuthError}
                toast={toast}
              />
            </div>
          )}

          {/* ================= SECTION: MEDIA LIBRARY ================= */}
          {section === 'media' && (
            <div className="adm-panel" style={{ padding: 0, overflow: 'hidden' }}>
              <MediaLibraryPanel onAuthError={handleAuthError} toast={toast} />
            </div>
          )}

          {/* ================= SECTION: WEBSITE CONTENT CMS ================= */}
          {activeCmsSubTab && isSuperAdmin && (
            <div className="adm-panel">
              <WebsiteContentManager
                activeSection={activeCmsSubTab}
                hideHeader
                createAction={cmsCreateAction}
                onAuthError={handleAuthError}
                toast={toast}
              />
            </div>
          )}

          {/* ================= SECTION: ACCOUNTS (SuperAdmin) ================= */}
          {section === 'accounts' && isSuperAdmin && (
            <div className="adm-panel">
              <div className="admin-config__head">
                <div>
                  <h2 className="section-title" style={{ margin: 0 }}>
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
          )}

          {/* ================= SECTION: BRANCH CONFIG (SuperAdmin) ================= */}
          {section === 'branches' && isSuperAdmin && (
            <div className="adm-panel">
              <div className="admin-subhead" style={{ marginBottom: 16 }}>
                <p>Chỉnh sửa hình ảnh đại diện, thông tin liên hệ, số giường và email nhận đơn cho từng chi nhánh.</p>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => navigate('cms-banners')}
                >
                  Quản lý Banner &amp; Bộ ảnh không gian →
                </button>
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
                    image: b.image,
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
                          onClick={() => {
                            setAccountScopeFilter(b.id);
                            navigate('accounts');
                          }}
                        >
                          Xem TK
                        </button>
                      </div>

                      <div className="branch-config-card__fields">
                        <MediaPicker
                          label="Ảnh đại diện cơ sở"
                          theme="light"
                          defaultFolder="space"
                          uploadFolder="space"
                          value={draft.image}
                          onChange={(url) => onBranchDraftChange(b.id, 'image', url)}
                          onAuthError={handleAuthError}
                          toast={toast}
                        />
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
          )}

          {/* ================= SECTION: EMAIL CONFIG (SuperAdmin) ================= */}
          {section === 'email' && isSuperAdmin && (
            <div className="adm-panel">
              <EmailConfigPanel
                onSavedCatalog={reloadCatalog}
                onAuthError={handleAuthError}
                toast={toast}
              />
            </div>
          )}
        </section>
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
                  {detailBooking.time ? `${detailBooking.time} · ` : 'Linh hoạt · '}
                  {weekdayVn(detailBooking.date)}, {formatDateVn(detailBooking.date)}
                </dd>
              </div>
              <div>
                <dt>Tổng tạm tính</dt>
                <dd style={{ color: 'var(--c-gold)', fontWeight: 700 }}>{formatPriceOrContact(detailBooking.total)}</dd>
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
                  onChange={(e) => setAccountModal({ ...accountModal, role: e.target.value as AdminRole })}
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
    </div>
  );
}
