import type { Article, ArticleCategory, Block } from '../data/articles';
import type { Promotion, Testimonial } from '../data/content';
import type { ServiceLanding, Treatment } from '../data/services';
import type { Branch } from '../data/site';
import type { Booking, BookingErrors, BookingInput, BookingStatus, Consultation, Slot } from './booking';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const TOKEN_KEY = 'osaka.admin.token';
const USER_KEY = 'osaka.admin.user';

export type MediaFolder = 'uploads' | 'services' | 'promotions' | 'articles' | 'reviews' | 'space';

export interface MediaAsset {
  id: string;
  url: string;
  fileName: string;
  title: string;
  folder: MediaFolder | string;
  contentType: string;
  sizeBytes: number;
  width: number;
  height: number;
  uploadedBy: string;
  createdAt: string;
}

/** Ensures uploaded `/api/media/...` URLs point to the configured API host (e.g. Render) when running on Vercel. */
export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/api/media/') && API_BASE) {
    return `${API_BASE}${trimmed}`;
  }
  return trimmed;
}

export interface FaqItem {
  id?: number;
  q: string;
  a: string;
}

export interface SiteInfoConfig {
  name: string;
  slogan: string;
  hotline: string;
  hotlineRaw: string;
  email: string;
  hours: string;
  copyright: string;
}

export interface SocialLinkConfig {
  id: string;
  label: string;
  href: string;
  icon: 'facebook' | 'messenger' | 'tiktok' | 'instagram' | 'youtube' | 'gmail';
}

export interface PhilosophyConfig {
  script: string;
  title: string;
  paragraph: string;
  bullets: string[];
  image: string;
  /** 'single' uses `image`; 'collage' renders up to 4 individually chosen photos in a 2×2 grid. */
  imageMode?: 'single' | 'collage';
  /** Up to 4 individual photos for the Philosophy collage (slots 0..3). */
  images?: string[];
}

export interface StatItemConfig {
  value: number;
  suffix: string;
  label: string;
}

export interface TeamBannerConfig {
  eyebrow: string;
  title: string;
  lead: string;
  image?: string;
}

export interface HeroSlideConfig {
  id: string;
  kind: 'image' | 'composed';
  src: string;
  alt: string;
  to: string;
  pos?: string;
  eyebrow?: string;
  title?: string;
  text?: string;
  cta?: string;
}

export interface GalleryPhotoConfig {
  id: string;
  src: string;
  alt: string;
}

export interface PageBannersConfig {
  about: string;
  services: string;
  pricing: string;
  blog: string;
  contact: string;
  bookings: string;
  whyChoose: string;
  faq: string;
}

export interface SiteConfigData {
  site: SiteInfoConfig;
  socials: SocialLinkConfig[];
  philosophy: PhilosophyConfig;
  stats: StatItemConfig[];
  teamBanner: TeamBannerConfig;
  heroSlides: HeroSlideConfig[];
  gallery: GalleryPhotoConfig[];
  pageBanners: PageBannersConfig;
  faqHotline?: string;
}

export interface CatalogData {
  branches: Branch[];
  services: ServiceLanding[];
  treatments: Treatment[];
  promotions: Promotion[];
  testimonials: Testimonial[];
  articles: Article[];
  homeFaqs: FaqItem[];
  siteConfig?: Partial<SiteConfigData> | null;
}

export interface SlotsResponse {
  slots: Slot[];
  nextAvailableDate: string | null;
}

export interface SearchResponse {
  services: ServiceLanding[];
  treatments: Treatment[];
  articles: Article[];
}

export type AdminRole = 'SuperAdmin' | 'BranchAdmin';

export interface AdminUser {
  username: string;
  displayName: string;
  role: AdminRole;
  branchId: string | null;
  branchName: string | null;
}

export interface LoginResponse extends AdminUser {
  token: string;
  expiresAt: string;
}

export interface AdminAccount {
  id: number;
  username: string;
  displayName: string;
  role: AdminRole;
  branchId: string | null;
  branchName: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface BranchEmailItem {
  branchId: string;
  branchName: string;
  notificationEmail: string | null;
}

export interface EmailSettings {
  enabled: boolean;
  smtpHost: string;
  smtpPort: number;
  useSsl: boolean;
  username: string;
  hasPassword: boolean;
  fromEmail: string;
  fromName: string;
  adminNotificationEmail: string;
  siteUrl: string;
  sendCustomerOnCreate: boolean;
  sendCustomerOnConfirm: boolean;
  sendCustomerOnCancel: boolean;
  sendAdminOnNewOrder: boolean;
  updatedAt: string;
  branchEmails: BranchEmailItem[];
  relayConfigured?: boolean;
  relayTargetUrl?: string | null;
}

export interface UpdateEmailSettingsPayload {
  enabled: boolean;
  smtpHost: string;
  smtpPort: number;
  useSsl: boolean;
  username: string;
  password?: string;
  clearPassword: boolean;
  fromEmail: string;
  fromName: string;
  adminNotificationEmail: string;
  siteUrl: string;
  sendCustomerOnCreate: boolean;
  sendCustomerOnConfirm: boolean;
  sendCustomerOnCancel: boolean;
  sendAdminOnNewOrder: boolean;
  branchEmails: Record<string, string | null>;
}

export interface EmailLogItem {
  id: number;
  bookingId: string | null;
  branchId: string | null;
  kind: 'admin_new_order' | 'customer_received' | 'customer_confirmed' | 'customer_cancelled' | 'test' | string;
  toEmail: string;
  subject: string;
  status: 'sent' | 'failed' | 'skipped' | string;
  errorMessage: string | null;
  createdAt: string;
}

export interface EmailActionResult {
  ok: boolean;
  message: string;
  log?: EmailLogItem | null;
}

export interface SaveArticlePayload {
  slug?: string;
  title: string;
  excerpt?: string;
  image?: string;
  imagePos?: string;
  category: ArticleCategory;
  date?: string;
  author?: string;
  body: Block[];
  contentHtml?: string;
  isActive?: boolean;
  showOnHome?: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
}

export interface AdminSummary {
  total: number;
  today: number;
  pending: number;
  confirmed: number;
  revenue: number;
  unhandledConsultations: number;
}

export interface OrderStreamEvent {
  type: 'booking.created' | 'booking.updated' | 'booking.cancelled' | 'consultation.created';
  branchId: string | null;
  booking: Booking | null;
  consultation: (Consultation & { branchId?: string | null }) | null;
  timestamp: string;
}

export type ConsultationItem = Consultation & { branchId?: string | null };

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getSavedAdminUser(): AdminUser | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}

export function saveAdminSession(res: LoginResponse): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, res.token);
    sessionStorage.setItem(
      USER_KEY,
      JSON.stringify({
        username: res.username,
        displayName: res.displayName,
        role: res.role,
        branchId: res.branchId,
        branchName: res.branchName,
      }),
    );
  } catch {
    /* ignore */
  }
}

export function clearAdminSession(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

async function request<T>(
  path: string,
  opts: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const headers = new Headers(opts.headers);
  if (opts.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (opts.auth) {
    const token = getAdminToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }

  if (!res.ok) {
    const msg =
      typeof json === 'object' && json !== null && 'message' in json
        ? String((json as { message: unknown }).message)
        : `HTTP ${res.status}`;
    throw new ApiError(res.status, msg, json);
  }
  return json as T;
}

const qs = (params: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
};

export const api = {
  health: () => request<{ status: string; database: string; time: string }>('/api/health'),

  getCatalog: (signal?: AbortSignal) => request<CatalogData>('/api/catalog', { signal, cache: 'no-store' }),

  search: async (q: string, signal?: AbortSignal): Promise<SearchResponse> => {
    const res = await request<SearchResponse>(`/api/search${qs({ q })}`, { signal });
    return {
      services: (res.services ?? []).map((s) => ({
        ...s,
        cardImage: resolveMediaUrl(s.cardImage),
        hero: s.hero ? { ...s.hero, image: resolveMediaUrl(s.hero.image) } : s.hero,
      })),
      treatments: (res.treatments ?? []).map((t) => ({ ...t, image: resolveMediaUrl(t.image) })),
      articles: (res.articles ?? []).map((a) => ({ ...a, image: resolveMediaUrl(a.image) })),
    };
  },

  getSlots: (
    params: { branchId: string; date: string; serviceId?: string; people: number },
    signal?: AbortSignal,
  ) => request<SlotsResponse>(`/api/slots${qs(params)}`, { signal }),

  createBooking: async (
    input: BookingInput,
  ): Promise<{ booking?: Booking; errors: BookingErrors }> => {
    const body = {
      name: input.name,
      phone: input.phone,
      email: input.email.trim() || null,
      people: Number(input.people) || 0,
      branchId: input.branchId,
      serviceId: input.serviceId,
      date: input.date,
      time: input.time,
      note: input.note.trim() || null,
    };
    try {
      const res = await request<{ booking?: Booking; errors: BookingErrors }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      return { booking: res.booking ?? undefined, errors: res.errors ?? {} };
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && typeof err.data === 'object' && err.data && 'errors' in err.data) {
        const payload = err.data as { booking?: Booking; errors: BookingErrors };
        return { booking: payload.booking ?? undefined, errors: payload.errors ?? {} };
      }
      throw err;
    }
  },

  lookupBookings: (q: string, signal?: AbortSignal) =>
    request<Booking[]>(`/api/bookings/lookup${qs({ q })}`, { signal }),

  cancelBooking: async (id: string): Promise<{ ok: boolean; message: string }> => {
    try {
      return await request<{ ok: boolean; message: string }>(`/api/bookings/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
      });
    } catch (err) {
      if (err instanceof ApiError && typeof err.data === 'object' && err.data && 'message' in err.data) {
        return { ok: false, message: String((err.data as { message: unknown }).message) };
      }
      throw err;
    }
  },

  createConsultation: async (input: {
    name: string;
    phone: string;
    topic: string;
    message: string;
    branchId?: string;
  }): Promise<{ item?: ConsultationItem; errors: Record<string, string> }> => {
    try {
      const res = await request<{ item?: ConsultationItem; errors: Record<string, string> }>('/api/consultations', {
        method: 'POST',
        body: JSON.stringify({
          name: input.name,
          phone: input.phone,
          topic: input.topic,
          message: input.message,
          branchId: input.branchId || null,
        }),
      });
      return { item: res.item ?? undefined, errors: res.errors ?? {} };
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && typeof err.data === 'object' && err.data && 'errors' in err.data) {
        const payload = err.data as { item?: ConsultationItem; errors: Record<string, string> };
        return { item: payload.item ?? undefined, errors: payload.errors ?? {} };
      }
      throw err;
    }
  },

  // Admin auth
  login: async (username: string, password: string): Promise<LoginResponse> => {
    const res = await request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    saveAdminSession(res);
    return res;
  },

  me: () => request<AdminUser>('/api/auth/me', { auth: true }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Admin orders & consultations (automatically scoped to branch for BranchAdmin)
  adminSummary: (signal?: AbortSignal) => request<AdminSummary>('/api/admin/summary', { auth: true, signal }),

  adminBookings: (
    filters: { status?: string; branch?: string; date?: string; q?: string },
    signal?: AbortSignal,
  ) => request<Booking[]>(`/api/admin/bookings${qs(filters)}`, { auth: true, signal }),

  adminUpdateBookingStatus: (id: string, status: BookingStatus) =>
    request<Booking>(`/api/admin/bookings/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ status }),
    }),

  adminExportBookingsCsv: async (filters: { status?: string; branch?: string; date?: string; q?: string }) => {
    const token = getAdminToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/api/admin/bookings/export${qs(filters)}`, { headers });
    if (!res.ok) throw new ApiError(res.status, `HTTP ${res.status}`);
    return res.blob();
  },

  adminConsultations: (signal?: AbortSignal) =>
    request<ConsultationItem[]>('/api/admin/consultations', { auth: true, signal }),

  adminUpdateConsultationHandled: (id: string, handled: boolean) =>
    request<ConsultationItem>(`/api/admin/consultations/${encodeURIComponent(id)}/handled`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ handled }),
    }),

  // Real-time SSE stream of incoming customer orders with JWT header auth + auto-reconnect
  subscribeOrderStream: (handlers: {
    onEvent: (evt: OrderStreamEvent) => void;
    onStatus?: (status: 'live' | 'reconnecting') => void;
    onUnauthorized?: () => void;
  }) => {
    let disposed = false;
    let ac = new AbortController();

    const connect = async () => {
      while (!disposed) {
        const token = getAdminToken();
        if (!token) return;
        ac = new AbortController();
        try {
          const res = await fetch(`${API_BASE}/api/admin/stream`, {
            headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
            signal: ac.signal,
          });
          if (res.status === 401) {
            handlers.onUnauthorized?.();
            return;
          }
          if (!res.ok || !res.body) {
            handlers.onStatus?.('reconnecting');
            await new Promise((r) => window.setTimeout(r, 3000));
            continue;
          }

          handlers.onStatus?.('live');
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = '';

          while (!disposed) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const blocks = buf.split('\n\n');
            buf = blocks.pop() ?? '';
            for (const block of blocks) {
              if (!block.trim() || block.startsWith(':')) continue;
              let eventName = 'message';
              let dataStr = '';
              for (const line of block.split('\n')) {
                if (line.startsWith('event:')) eventName = line.slice(6).trim();
                else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
              }
              if (eventName === 'order' && dataStr) {
                try {
                  handlers.onEvent(JSON.parse(dataStr) as OrderStreamEvent);
                } catch {
                  /* ignore malformed frame */
                }
              }
            }
          }
        } catch {
          /* disconnected or aborted */
        }

        if (!disposed) {
          handlers.onStatus?.('reconnecting');
          await new Promise((r) => window.setTimeout(r, 2500));
        }
      }
    };

    void connect();
    return () => {
      disposed = true;
      ac.abort();
    };
  },

  // SuperAdmin: Accounts & Branch Configuration
  adminAccounts: (signal?: AbortSignal) =>
    request<AdminAccount[]>('/api/admin/accounts', { auth: true, signal }),

  adminCreateAccount: (payload: {
    username: string;
    password: string;
    displayName: string;
    role: AdminRole;
    branchId: string | null;
  }) =>
    request<AdminAccount>('/api/admin/accounts', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminUpdateAccount: (
    id: number,
    payload: {
      displayName?: string;
      role?: AdminRole;
      branchId?: string | null;
      isActive?: boolean;
      newPassword?: string;
    },
  ) =>
    request<AdminAccount>(`/api/admin/accounts/${id}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminDeleteAccount: (id: number) =>
    request<{ ok: boolean; message: string }>(`/api/admin/accounts/${id}`, {
      method: 'DELETE',
      auth: true,
    }),

  adminUpdateBranch: (
    id: string,
    payload: {
      name: string;
      shortName: string;
      address: string;
      phone: string;
      hours: string;
      capacity: number;
      notificationEmail?: string | null;
      image?: string;
    },
  ) =>
    request<Branch>(`/api/admin/branches/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  // Admin: Email Configuration, Test & Confirmation Resend
  adminEmailSettings: (signal?: AbortSignal) =>
    request<EmailSettings>('/api/admin/email-settings', { auth: true, signal }),

  adminUpdateEmailSettings: (payload: UpdateEmailSettingsPayload) =>
    request<EmailSettings>('/api/admin/email-settings', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminTestEmail: async (toEmail: string): Promise<EmailActionResult> => {
    try {
      return await request<EmailActionResult>('/api/admin/email-settings/test', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({ toEmail }),
      });
    } catch (err) {
      if (err instanceof ApiError && typeof err.data === 'object' && err.data && 'message' in err.data) {
        return err.data as EmailActionResult;
      }
      throw err;
    }
  },

  adminEmailLogs: (bookingId?: string, signal?: AbortSignal) =>
    request<EmailLogItem[]>(`/api/admin/email-logs${qs({ bookingId })}`, { auth: true, signal }),

  adminSendBookingConfirmationEmail: async (id: string): Promise<EmailActionResult> => {
    try {
      return await request<EmailActionResult>(`/api/admin/bookings/${encodeURIComponent(id)}/send-confirmation-email`, {
        method: 'POST',
        auth: true,
      });
    } catch (err) {
      if (err instanceof ApiError && typeof err.data === 'object' && err.data && 'message' in err.data) {
        return err.data as EmailActionResult;
      }
      throw err;
    }
  },

  // Admin: Cẩm nang Articles CMS
  adminArticles: (signal?: AbortSignal) =>
    request<Article[]>('/api/admin/articles', { auth: true, signal }),

  adminCreateArticle: (payload: SaveArticlePayload) =>
    request<Article>('/api/admin/articles', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminUpdateArticle: (slug: string, payload: SaveArticlePayload) =>
    request<Article>(`/api/admin/articles/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminPatchArticleFlags: (slug: string, payload: { isActive?: boolean; showOnHome?: boolean }) =>
    request<Article>(`/api/admin/articles/${encodeURIComponent(slug)}/flags`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminDeleteArticle: (slug: string) =>
    request<{ ok: boolean; message: string }>(`/api/admin/articles/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
      auth: true,
    }),

  // SuperAdmin: Website Content CMS (SiteConfig, Services, Treatments, Promotions, Testimonials, FAQs)
  adminUpdateSiteConfig: (payload: SiteConfigData) =>
    request<SiteConfigData>('/api/admin/site-config', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminUpdateServiceCategory: (
    slug: string,
    payload: {
      name: string;
      tabLabel: string;
      shortDesc: string;
      cardImage?: string;
      cardImagePos?: string | null;
      featured: boolean;
      heroImage?: string;
    },
  ) =>
    request<ServiceLanding>(`/api/admin/services/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminCreateTreatment: (payload: {
    id?: string;
    categoryId: string;
    name: string;
    duration: number;
    price: number;
    gender?: 'nam' | 'nu' | null;
    description: string;
    image?: string;
    imagePos?: string | null;
    popular: boolean;
  }) =>
    request<Treatment>('/api/admin/treatments', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminUpdateTreatment: (
    id: string,
    payload: {
      categoryId: string;
      name: string;
      duration: number;
      price: number;
      gender?: 'nam' | 'nu' | null;
      description: string;
      image?: string;
      imagePos?: string | null;
      popular: boolean;
    },
  ) =>
    request<Treatment>(`/api/admin/treatments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminDeleteTreatment: (id: string) =>
    request<{ ok: boolean; message: string }>(`/api/admin/treatments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true,
    }),

  adminCreatePromotion: (payload: {
    id?: string;
    title: string;
    excerpt: string;
    image?: string;
    discountPercent: number;
    validUntil: string;
    appliesTo: string[];
    details: string[];
  }) =>
    request<Promotion>('/api/admin/promotions', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminUpdatePromotion: (
    id: string,
    payload: {
      title: string;
      excerpt: string;
      image?: string;
      discountPercent: number;
      validUntil: string;
      appliesTo: string[];
      details: string[];
    },
  ) =>
    request<Promotion>(`/api/admin/promotions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminDeletePromotion: (id: string) =>
    request<{ ok: boolean; message: string }>(`/api/admin/promotions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true,
    }),

  adminCreateTestimonial: (payload: {
    name: string;
    location: string;
    rating: number;
    text: string;
    avatar?: string;
    photo?: string | null;
    photoPos?: string | null;
  }) =>
    request<Testimonial>('/api/admin/testimonials', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminUpdateTestimonial: (
    id: string,
    payload: {
      name: string;
      location: string;
      rating: number;
      text: string;
      avatar?: string;
      photo?: string | null;
      photoPos?: string | null;
    },
  ) =>
    request<Testimonial>(`/api/admin/testimonials/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminDeleteTestimonial: (id: string) =>
    request<{ ok: boolean; message: string }>(`/api/admin/testimonials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true,
    }),

  adminCreateFaq: (payload: { q: string; a: string }) =>
    request<FaqItem>('/api/admin/faqs', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminUpdateFaq: (id: number, payload: { q: string; a: string }) =>
    request<FaqItem>(`/api/admin/faqs/${id}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),

  adminDeleteFaq: (id: number) =>
    request<{ ok: boolean; message: string }>(`/api/admin/faqs/${id}`, {
      method: 'DELETE',
      auth: true,
    }),

  // ================= Media Library =================
  adminMedia: async (folder?: string, signal?: AbortSignal): Promise<MediaAsset[]> => {
    const qs = folder && folder !== 'all' ? `?folder=${encodeURIComponent(folder)}` : '';
    const list = await request<MediaAsset[]>(`/api/admin/media${qs}`, { auth: true, signal });
    return list.map((m) => ({ ...m, url: resolveMediaUrl(m.url) }));
  },

  adminUploadMedia: async (
    file: File | Blob,
    opts: { fileName?: string; title?: string; folder?: MediaFolder; width?: number; height?: number } = {},
  ): Promise<MediaAsset> => {
    const form = new FormData();
    const fname = opts.fileName ?? (file instanceof File ? file.name : 'image.webp');
    form.append('file', file, fname);
    if (opts.title) form.append('title', opts.title);
    if (opts.folder) form.append('folder', opts.folder);
    if (opts.width) form.append('width', String(opts.width));
    if (opts.height) form.append('height', String(opts.height));

    const headers = new Headers();
    const token = getAdminToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const res = await fetch(`${API_BASE}/api/admin/media`, {
      method: 'POST',
      headers,
      body: form,
    });
    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    if (!res.ok) {
      const apiMsg =
        json && typeof json === 'object' && 'message' in json
          ? String((json as { message?: unknown }).message ?? '')
          : '';
      throw new ApiError(res.status, apiMsg || `Tải ảnh thất bại (${res.status})`, json);
    }
    const item = json as MediaAsset;
    return { ...item, url: resolveMediaUrl(item.url) };
  },

  adminUpdateMedia: async (id: string, payload: { title: string; folder: string }): Promise<MediaAsset> => {
    const item = await request<MediaAsset>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    });
    return { ...item, url: resolveMediaUrl(item.url) };
  },

  adminDeleteMedia: (id: string) =>
    request<{ message: string }>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true,
    }),
};
