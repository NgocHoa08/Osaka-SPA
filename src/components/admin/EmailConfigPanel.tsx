import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '../ui';
import {
  api,
  ApiError,
  type EmailLogItem,
  type EmailSettings,
} from '../../lib/api';

const APP_PASSWORD_LINKS = {
  gmail2fa: 'https://myaccount.google.com/signinoptions/two-step-verification',
  gmail: 'https://myaccount.google.com/apppasswords',
  outlook: 'https://account.microsoft.com/security',
  zoho: 'https://accounts.zoho.com/home#security/security_pwd',
  brevoRegister: 'https://app.brevo.com/account/register',
  brevoApiKey: 'https://app.brevo.com/settings/keys/api',
  brevoSenders: 'https://app.brevo.com/senders/list',
  resendApiKey: 'https://resend.com/api-keys',
} as const;

function getAppPasswordLink(host: string): { label: string; url: string } {
  const h = host.toLowerCase();
  if (h.includes('office365') || h.includes('outlook') || h.includes('live.com')) {
    return { label: 'Lấy App Password Outlook ↗', url: APP_PASSWORD_LINKS.outlook };
  }
  if (h.includes('zoho')) {
    return { label: 'Lấy App Password Zoho ↗', url: APP_PASSWORD_LINKS.zoho };
  }
  return { label: 'Lấy App Password Gmail ↗', url: APP_PASSWORD_LINKS.gmail };
}

const SMTP_PRESETS = [
  { label: 'Gmail (587 STARTTLS)', host: 'smtp.gmail.com', port: 587, useSsl: true },
  { label: 'Gmail (465 SSL)', host: 'smtp.gmail.com', port: 465, useSsl: true },
  { label: 'Outlook / Office365', host: 'smtp.office365.com', port: 587, useSsl: true },
  { label: 'Zoho Mail', host: 'smtp.zoho.com', port: 465, useSsl: true },
];

const KIND_LABELS: Record<string, string> = {
  admin_new_order: 'Đơn mới → Quản trị',
  customer_received: 'Tiếp nhận → Khách',
  customer_confirmed: 'Xác nhận → Khách',
  customer_cancelled: 'Hủy lịch → Khách',
  test: 'Thư kiểm tra SMTP',
};

const STATUS_LABELS: Record<string, { text: string; cls: string }> = {
  sent: { text: 'Đã gửi', cls: 'status--confirmed' },
  failed: { text: 'Lỗi gửi', cls: 'status--cancelled' },
  skipped: { text: 'Bỏ qua', cls: 'status--pending' },
};

interface EmailConfigPanelProps {
  onSavedCatalog: () => Promise<void>;
  onAuthError: (err: unknown) => boolean;
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function EmailConfigPanel({ onSavedCatalog, onAuthError, toast }: EmailConfigPanelProps) {
  const [settings, setSettings] = useState<EmailSettings | null>(null);
  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Editable form state
  const [enabled, setEnabled] = useState(false);
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('587');
  const [useSsl, setUseSsl] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [clearPassword, setClearPassword] = useState(false);
  const [fromEmail, setFromEmail] = useState('');
  const [fromName, setFromName] = useState('Osaka Spa');
  const [adminNotificationEmail, setAdminNotificationEmail] = useState('');
  const [siteUrl, setSiteUrl] = useState('http://localhost:5173');
  const [sendCustomerOnCreate, setSendCustomerOnCreate] = useState(true);
  const [sendCustomerOnConfirm, setSendCustomerOnConfirm] = useState(true);
  const [sendCustomerOnCancel, setSendCustomerOnCancel] = useState(true);
  const [sendAdminOnNewOrder, setSendAdminOnNewOrder] = useState(true);
  const [branchEmails, setBranchEmails] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  // Test email state
  const [testTo, setTestTo] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const applySettings = useCallback((s: EmailSettings) => {
    setSettings(s);
    setEnabled(s.enabled);
    setSmtpHost(s.smtpHost);
    setSmtpPort(String(s.smtpPort));
    setUseSsl(s.useSsl);
    setUsername(s.username);
    setPassword('');
    setClearPassword(false);
    setFromEmail(s.fromEmail);
    setFromName(s.fromName);
    setAdminNotificationEmail(s.adminNotificationEmail);
    const liveOrigin =
      typeof window !== 'undefined' && window.location.origin.startsWith('https://')
        ? window.location.origin
        : '';
    setSiteUrl(
      liveOrigin && (!s.siteUrl || s.siteUrl.includes('localhost'))
        ? liveOrigin
        : s.siteUrl,
    );
    setSendCustomerOnCreate(s.sendCustomerOnCreate);
    setSendCustomerOnConfirm(s.sendCustomerOnConfirm);
    setSendCustomerOnCancel(s.sendCustomerOnCancel);
    setSendAdminOnNewOrder(s.sendAdminOnNewOrder);
    const map: Record<string, string> = {};
    for (const b of s.branchEmails) map[b.branchId] = b.notificationEmail ?? '';
    setBranchEmails(map);
    setTestTo((prev) => prev || s.adminNotificationEmail || s.fromEmail || '');
  }, []);

  const loadAll = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const [s, l] = await Promise.all([api.adminEmailSettings(signal), api.adminEmailLogs(undefined, signal)]);
        applySettings(s);
        setLogs(l);
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !onAuthError(err)) {
          toast('Không thể tải cấu hình email từ máy chủ.', 'error');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [applySettings, onAuthError, toast],
  );

  useEffect(() => {
    const ac = new AbortController();
    void loadAll(ac.signal);
    return () => ac.abort();
  }, [loadAll]);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const port = Number(smtpPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      setFormError('Cổng SMTP phải là số nguyên từ 1 đến 65535.');
      return;
    }
    setSaving(true);
    try {
      const payloadBranchEmails: Record<string, string | null> = {};
      Object.entries(branchEmails).forEach(([id, val]) => {
        payloadBranchEmails[id] = val.trim() || null;
      });
      const updated = await api.adminUpdateEmailSettings({
        enabled,
        smtpHost: smtpHost.trim(),
        smtpPort: port,
        useSsl,
        username: username.trim(),
        password: password || undefined,
        clearPassword,
        fromEmail: fromEmail.trim(),
        fromName: fromName.trim() || 'Osaka Spa',
        adminNotificationEmail: adminNotificationEmail.trim(),
        siteUrl: siteUrl.trim() || 'http://localhost:5173',
        sendCustomerOnCreate,
        sendCustomerOnConfirm,
        sendCustomerOnCancel,
        sendAdminOnNewOrder,
        branchEmails: payloadBranchEmails,
      });
      applySettings(updated);
      await onSavedCatalog();
      toast('Đã lưu cấu hình Email & địa chỉ nhận đơn theo cơ sở!');
    } catch (err) {
      if (!onAuthError(err)) {
        setFormError(err instanceof ApiError ? err.message : 'Không thể lưu cấu hình email.');
      }
    } finally {
      setSaving(false);
    }
  };

  const onSendTest = async (e: FormEvent) => {
    e.preventDefault();
    setTestResult(null);
    setTesting(true);
    try {
      const res = await api.adminTestEmail(testTo.trim());
      setTestResult({ ok: res.ok, message: res.message });
      toast(res.message, res.ok ? 'success' : 'error');
      const freshLogs = await api.adminEmailLogs();
      setLogs(freshLogs);
    } catch (err) {
      if (!onAuthError(err)) {
        const msg = err instanceof ApiError ? err.message : 'Không thể gửi email kiểm tra.';
        setTestResult({ ok: false, message: msg });
        toast(msg, 'error');
      }
    } finally {
      setTesting(false);
    }
  };

  const mailMode: 'brevo' | 'resend' | 'smtp' =
    smtpHost.trim().toLowerCase() === 'api:brevo'
      ? 'brevo'
      : smtpHost.trim().toLowerCase() === 'api:resend'
        ? 'resend'
        : 'smtp';

  const switchMode = (next: 'brevo' | 'resend' | 'smtp') => {
    if (next === 'brevo') {
      setSmtpHost('api:brevo');
      setSmtpPort('443');
      setUseSsl(true);
    } else if (next === 'resend') {
      setSmtpHost('api:resend');
      setSmtpPort('443');
      setUseSsl(true);
    } else {
      if (smtpHost.trim().toLowerCase().startsWith('api:')) {
        setSmtpHost('smtp.gmail.com');
        setSmtpPort('587');
        setUseSsl(true);
      }
    }
  };

  if (loading && !settings) {
    return <p style={{ opacity: 0.8, padding: 20 }}>Đang tải cấu hình Email...</p>;
  }

  return (
    <div className="mail-cfg">
      <div className="admin-config__head">
        <div>
          <h2 className="display gold-text section-title" style={{ fontSize: 30 }}>
            Cấu hình Email nhận đơn & gửi xác nhận khách hàng
          </h2>
          <p className="admin-head__sub">
            Thiết lập máy chủ SMTP (Gmail / Outlook / Zoho) để tự động nhận mail đơn hàng mới theo từng cơ sở và gửi mail xác nhận lại cho khách.
          </p>
        </div>
        <span className={`status ${enabled ? 'status--confirmed' : 'status--pending'}`} style={{ fontSize: 13, padding: '6px 14px' }}>
          {enabled ? 'Đang bật gửi Email tự động' : 'Gửi Email tự động đang tắt'}
        </span>
      </div>

      {!enabled && (mailMode !== 'smtp' || username.trim()) && (settings?.hasPassword || password.trim()) && (
        <div className="mail-test-msg mail-test-msg--err" style={{ marginBottom: 16 }}>
          Bạn đã nhập thông tin gửi thư nhưng công tắc <strong>“Bật gửi email tự động”</strong> vẫn đang tắt nên hệ thống chưa gửi thư khi có đơn mới. Hãy tích bật công tắc bên dưới rồi bấm <strong>Lưu cấu hình Mail</strong>.
        </div>
      )}

      <form onSubmit={onSave} className="mail-grid">
        {/* Card 1: Outgoing Mail Transport (HTTPS API or SMTP) */}
        <div className="art-card">
          <div className="art-card__head" style={{ marginBottom: 12 }}>
            <h3 className="art-card__title" style={{ marginBottom: 4 }}>
              1. Phương thức gửi mail (HTTPS API hoặc SMTP)
            </h3>
            <label className="mail-master-toggle">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              <span>
                <strong>Bật gửi email tự động</strong> khi có đơn mới hoặc khi xác nhận/hủy lịch hẹn
              </span>
            </label>
          </div>

          <div className="branch-chips" role="group" aria-label="Chọn phương thức gửi email" style={{ marginBottom: 12 }}>
            <button
              type="button"
              className={`branch-chip ${mailMode === 'smtp' ? 'is-active' : ''}`}
              onClick={() => switchMode('smtp')}
            >
              Gmail / SMTP (App Password)
            </button>
            <button
              type="button"
              className={`branch-chip ${mailMode === 'brevo' ? 'is-active' : ''}`}
              onClick={() => switchMode('brevo')}
            >
              Brevo API · HTTPS
            </button>
            <button
              type="button"
              className={`branch-chip ${mailMode === 'resend' ? 'is-active' : ''}`}
              onClick={() => switchMode('resend')}
            >
              Resend API · HTTPS
            </button>
          </div>

          {mailMode === 'smtp' && settings?.relayConfigured && (
            <div className="mail-test-msg mail-test-msg--ok" style={{ margin: '0 0 12px' }}>
              ✔ Đã kết nối cầu gửi Gmail SMTP qua Vercel HTTPS Relay (<code>{settings.relayTargetUrl}</code>). Bạn có thể dùng trực tiếp Gmail + App Password trên Render Free!
            </div>
          )}

          {mailMode === 'smtp' && (
            <div className="mail-presets" role="group" aria-label="Mẫu cấu hình SMTP phổ biến">
              <small>Chọn nhanh:</small>
              {SMTP_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="branch-chip"
                  onClick={() => {
                    setSmtpHost(p.host);
                    setSmtpPort(String(p.port));
                    setUseSsl(p.useSsl);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          <div className="art-meta-grid" style={{ marginTop: 12 }}>
            {mailMode === 'smtp' ? (
              <>
                <label className="cfg-field">
                  <span>Máy chủ SMTP (Host)*</span>
                  <input
                    className="input"
                    aria-label="Máy chủ SMTP"
                    placeholder="smtp.gmail.com"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                  />
                </label>
                <div className="cfg-row-2">
                  <label className="cfg-field">
                    <span>Cổng (Port)*</span>
                    <input
                      className="input"
                      aria-label="Cổng SMTP"
                      type="number"
                      min={1}
                      max={65535}
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(e.target.value)}
                    />
                  </label>
                  <label className="cfg-check" style={{ alignSelf: 'end', height: 38 }}>
                    <input
                      type="checkbox"
                      checked={useSsl}
                      onChange={(e) => setUseSsl(e.target.checked)}
                    />
                    <span>Dùng SSL/TLS</span>
                  </label>
                </div>

                <label className="cfg-field">
                  <span>Tài khoản đăng nhập SMTP (Username)</span>
                  <input
                    className="input"
                    aria-label="Tài khoản SMTP"
                    placeholder="your-email@gmail.com"
                    autoComplete="off"
                    value={username}
                    onChange={(e) => {
                      const next = e.target.value;
                      setUsername(next);
                      if (
                        next.includes('@') &&
                        (!fromEmail || fromEmail === 'osakaspavn@gmail.com' || fromEmail === username)
                      ) {
                        setFromEmail(next.trim());
                      }
                    }}
                  />
                </label>
                <label className="cfg-field">
                  <span className="cfg-field__label-row">
                    <span>
                      Mật khẩu ứng dụng (App Password){' '}
                      {settings?.hasPassword && <em className="pw-saved-tag">Đã lưu</em>}
                    </span>
                    <a
                      href={getAppPasswordLink(smtpHost).url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mail-ext-link"
                    >
                      {getAppPasswordLink(smtpHost).label}
                    </a>
                  </span>
                  <input
                    className="input"
                    type="password"
                    aria-label="Mật khẩu SMTP"
                    autoComplete="new-password"
                    placeholder={
                      settings?.hasPassword
                        ? 'Để trống nếu giữ nguyên mật khẩu đã lưu'
                        : 'Nhập App Password 16 ký tự (Gmail)'
                    }
                    value={password}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPassword(val);
                      if (val) {
                        setClearPassword(false);
                        if (!enabled) setEnabled(true);
                      }
                    }}
                  />
                </label>
              </>
            ) : (
              <label className="cfg-field art-meta-grid__full">
                <span className="cfg-field__label-row">
                  <span>
                    {mailMode === 'brevo' ? 'Brevo API Key (xkeysib-...)*' : 'Resend API Key (re_...)*'}{' '}
                    {settings?.hasPassword && <em className="pw-saved-tag">Đã lưu key</em>}
                  </span>
                  <a
                    href={mailMode === 'brevo' ? APP_PASSWORD_LINKS.brevoApiKey : APP_PASSWORD_LINKS.resendApiKey}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mail-ext-link"
                  >
                    {mailMode === 'brevo' ? 'Lấy Brevo API Key ↗' : 'Lấy Resend API Key ↗'}
                  </a>
                </span>
                <input
                  className="input"
                  type="password"
                  aria-label="Email API Key"
                  autoComplete="new-password"
                  placeholder={
                    settings?.hasPassword
                      ? 'Để trống nếu giữ nguyên API Key đã lưu'
                      : mailMode === 'brevo'
                        ? 'Dán Brevo API Key (bắt đầu bằng xkeysib-...)'
                        : 'Dán Resend API Key (bắt đầu bằng re_...)'
                  }
                  value={password}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPassword(val);
                    if (val) {
                      setClearPassword(false);
                      if (!enabled) setEnabled(true);
                    }
                  }}
                />
              </label>
            )}

            {settings?.hasPassword && (
              <label className="cfg-check art-meta-grid__full" style={{ fontSize: 13, opacity: 0.85 }}>
                <input
                  type="checkbox"
                  checked={clearPassword}
                  onChange={(e) => setClearPassword(e.target.checked)}
                />
                <span>{mailMode === 'smtp' ? 'Xóa mật khẩu SMTP đã lưu' : 'Xóa API Key đã lưu'}</span>
              </label>
            )}

            <label className="cfg-field">
              <span className="cfg-field__label-row">
                <span>Email người gửi (From Email)*</span>
                {mailMode === 'brevo' && (
                  <a
                    href={APP_PASSWORD_LINKS.brevoSenders}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mail-ext-link"
                  >
                    Xác minh Gmail gửi ↗
                  </a>
                )}
              </span>
              <input
                className="input"
                aria-label="Email người gửi"
                type="email"
                placeholder="your-email@gmail.com"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
              />
            </label>
            <label className="cfg-field">
              <span>Tên người gửi (From Name)</span>
              <input
                className="input"
                aria-label="Tên người gửi"
                placeholder="Osaka Spa"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
              />
            </label>

            <label className="cfg-field art-meta-grid__full">
              <span>Địa chỉ website (dùng cho nút “Tra cứu lịch hẹn” & “Mở trang quản trị” trong email)</span>
              <input
                className="input"
                aria-label="Địa chỉ website"
                placeholder="https://osaka-spa.vercel.app"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
              />
            </label>
          </div>

          {mailMode === 'brevo' ? (
            <div className="mail-hint">
              <strong style={{ color: 'var(--c-gold)' }}>
                Hướng dẫn gửi mail miễn phí trên Render Free (300 mail/ngày, không cần mua tên miền):
              </strong>
              <ul className="mail-hint__list">
                <li>
                  Bước 1:{' '}
                  <a href={APP_PASSWORD_LINKS.brevoRegister} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    Đăng ký tài khoản Brevo miễn phí bằng Gmail ↗
                  </a>
                </li>
                <li>
                  Bước 2: Vào{' '}
                  <a href={APP_PASSWORD_LINKS.brevoApiKey} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    SMTP &amp; API → API Keys ↗
                  </a>{' '}
                  → bấm <strong>Generate a new API key</strong> → copy dán vào ô <strong>Brevo API Key</strong> ở trên.
                </li>
                <li>
                  Bước 3: Điền đúng Gmail bạn dùng đăng ký Brevo vào ô <strong>Email người gửi</strong> (có thể thêm/xác minh thêm tại{' '}
                  <a href={APP_PASSWORD_LINKS.brevoSenders} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    Senders ↗
                  </a>
                  ) → bấm <strong>Lưu cấu hình Mail</strong> → bấm <strong>Gửi email thử</strong>!
                </li>
              </ul>
            </div>
          ) : mailMode === 'resend' ? (
            <div className="mail-hint">
              <strong style={{ color: 'var(--c-gold)' }}>Hướng dẫn Resend API (HTTPS 443 — chạy tốt trên Render Free):</strong>
              <ul className="mail-hint__list">
                <li>
                  Tạo API Key tại{' '}
                  <a href={APP_PASSWORD_LINKS.resendApiKey} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    resend.com/api-keys ↗
                  </a>
                  . Nếu chưa xác minh tên miền riêng, dùng <code>onboarding@resend.dev</code> để test về chính email đăng ký Resend.
                </li>
              </ul>
            </div>
          ) : (
            <div className="mail-hint">
              <strong style={{ color: 'var(--c-gold)' }}>
                Hướng dẫn dùng Gmail App Password trên Render Free &amp; Link lấy App Password:
              </strong>
              <ul className="mail-hint__list">
                <li>
                  <strong>Chạy trên Render Free + Vercel:</strong> Thêm cùng 1 biến môi trường <code>MAIL_RELAY_SECRET</code> trên cả <strong>Vercel</strong> và <strong>Render</strong>, điền <strong>Địa chỉ website</strong> ở trên là link <code>https://....vercel.app</code> của bạn rồi lưu lại — Backend sẽ gửi Gmail App Password qua cầu <code>/api/send-mail</code> trên Vercel (miễn phí, không bị chặn cổng).
                </li>
                <li>
                  <strong>Gmail App Password:</strong>{' '}
                  <a href={APP_PASSWORD_LINKS.gmail2fa} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    Bật 2FA ↗
                  </a>{' '}
                  →{' '}
                  <a href={APP_PASSWORD_LINKS.gmail} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    Tạo App Password 16 ký tự ↗
                  </a>
                </li>
                <li>
                  <strong>Outlook:</strong>{' '}
                  <a href={APP_PASSWORD_LINKS.outlook} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    Microsoft Security ↗
                  </a>{' '}
                  · <strong>Zoho:</strong>{' '}
                  <a href={APP_PASSWORD_LINKS.zoho} target="_blank" rel="noopener noreferrer" className="mail-ext-link">
                    Zoho App Passwords ↗
                  </a>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Card 2: Order Recipient Emails & Automation Rules */}
        <div className="art-card">
          <h3 className="art-card__title">2. Email nhận đơn theo từng cơ sở & Tự động gửi khách</h3>

          <div className="mail-stack">
            <label className="cfg-field">
              <span>Email Quản trị tổng (nhận thông báo đơn mới của tất cả cơ sở)</span>
              <input
                className="input"
                aria-label="Email quản trị tổng"
                type="email"
                placeholder="quanly@osakaspa.vn"
                value={adminNotificationEmail}
                onChange={(e) => setAdminNotificationEmail(e.target.value)}
              />
            </label>

            <div className="mail-branch-box">
              <strong style={{ fontSize: 13, color: 'var(--c-gold)' }}>
                Email nhận đơn riêng từng cơ sở (đơn thuộc cơ sở nào gửi đúng mail cơ sở đó):
              </strong>
              {(settings?.branchEmails ?? []).map((b) => (
                <label key={b.branchId} className="cfg-field">
                  <span>
                    {b.branchName} (<code>{b.branchId}</code>)
                  </span>
                  <input
                    className="input"
                    type="email"
                    aria-label={`Email nhận đơn ${b.branchName}`}
                    placeholder={`${b.branchId}@osakaspa.vn`}
                    value={branchEmails[b.branchId] ?? ''}
                    onChange={(e) =>
                      setBranchEmails((prev) => ({ ...prev, [b.branchId]: e.target.value }))
                    }
                  />
                </label>
              ))}
            </div>

            <div className="mail-rules">
              <strong style={{ fontSize: 13, color: 'var(--c-gold)' }}>Kịch bản gửi email tự động:</strong>
              <label className="cfg-check">
                <input
                  type="checkbox"
                  checked={sendAdminOnNewOrder}
                  onChange={(e) => setSendAdminOnNewOrder(e.target.checked)}
                />
                <span>Gửi mail thông báo <strong>đơn đặt hàng mới</strong> tới cơ sở & Quản trị tổng</span>
              </label>
              <label className="cfg-check">
                <input
                  type="checkbox"
                  checked={sendCustomerOnCreate}
                  onChange={(e) => setSendCustomerOnCreate(e.target.checked)}
                />
                <span>Gửi mail <strong>tiếp nhận yêu cầu đặt lịch</strong> cho khách ngay khi đặt thành công</span>
              </label>
              <label className="cfg-check">
                <input
                  type="checkbox"
                  checked={sendCustomerOnConfirm}
                  onChange={(e) => setSendCustomerOnConfirm(e.target.checked)}
                />
                <span>Gửi mail <strong>xác nhận lịch hẹn chính thức</strong> cho khách khi Admin bấm “Xác nhận”</span>
              </label>
              <label className="cfg-check">
                <input
                  type="checkbox"
                  checked={sendCustomerOnCancel}
                  onChange={(e) => setSendCustomerOnCancel(e.target.checked)}
                />
                <span>Gửi mail <strong>thông báo hủy lịch</strong> cho khách khi lịch hẹn bị hủy</span>
              </label>
            </div>
          </div>

          {formError && (
            <p className="bform__error" role="alert" style={{ marginTop: 12 }}>
              {formError}
            </p>
          )}

          <div className="art-editor__footer">
            <Button type="submit" size="lg" arrow={false} disabled={saving}>
              {saving ? 'Đang lưu cấu hình...' : 'Lưu cấu hình Mail'}
            </Button>
          </div>
        </div>
      </form>

      {/* Card 3: Test SMTP Connection */}
      <div className="art-card" style={{ marginTop: 20 }}>
        <h3 className="art-card__title">3. Kiểm tra gửi email (Test SMTP)</h3>
        <form onSubmit={onSendTest} className="mail-test-row">
          <input
            className="input"
            type="email"
            aria-label="Email nhận thử"
            placeholder="Nhập email muốn nhận thư kiểm tra..."
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            required
          />
          <Button type="submit" arrow={false} disabled={testing}>
            {testing ? 'Đang gửi thử...' : 'Gửi email thử'}
          </Button>
        </form>
        {testResult && (
          <p
            role="status"
            className={`mail-test-msg ${testResult.ok ? 'mail-test-msg--ok' : 'mail-test-msg--err'}`}
          >
            {testResult.message}
          </p>
        )}
      </div>

      {/* Card 4: Email Delivery Logs */}
      <div className="art-card" style={{ marginTop: 20 }}>
        <div className="admin-config__head" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="art-card__title" style={{ marginBottom: 2 }}>
              4. Lịch sử gửi email ({logs.length} gần nhất)
            </h3>
            <small style={{ opacity: 0.78 }}>
              Theo dõi trạng thái gửi thư thông báo đơn hàng và thư xác nhận gửi cho khách hàng.
            </small>
          </div>
          <button type="button" className="btn btn--outline" onClick={() => void loadAll()}>
            Làm mới nhật ký
          </button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Loại thư</th>
                <th>Mã đơn</th>
                <th>Người nhận</th>
                <th>Tiêu đề</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>
                    Chưa có lịch sử gửi email nào.
                  </td>
                </tr>
              )}
              {logs.map((l) => {
                const st = STATUS_LABELS[l.status] ?? { text: l.status, cls: '' };
                return (
                  <tr key={l.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(l.createdAt).toLocaleString('vi-VN')}</td>
                    <td>{KIND_LABELS[l.kind] ?? l.kind}</td>
                    <td>{l.bookingId ?? '—'}</td>
                    <td>{l.toEmail}</td>
                    <td>
                      {l.subject}
                      {l.errorMessage && (
                        <>
                          <br />
                          <small style={{ color: '#fca5a5' }}>{l.errorMessage}</small>
                        </>
                      )}
                    </td>
                    <td>
                      <span className={`status ${st.cls}`}>{st.text}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
