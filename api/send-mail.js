import { timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';

function safeEquals(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  const expectedSecret = (process.env.MAIL_RELAY_SECRET || '').trim();
  if (!expectedSecret) {
    return res.status(503).json({
      ok: false,
      message: 'Chưa cấu hình biến môi trường MAIL_RELAY_SECRET trên Vercel.',
    });
  }

  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !safeEquals(token, expectedSecret)) {
    return res.status(401).json({ ok: false, message: 'Sai khóa xác thực MAIL_RELAY_SECRET.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, message: 'JSON body không hợp lệ.' });
    }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, message: 'Thiếu dữ liệu gửi email.' });
  }

  const smtpHost = String(body.smtpHost || '').trim();
  const smtpPort = Number(body.smtpPort) || 587;
  const useSsl = body.useSsl !== false;
  const username = String(body.username || '').trim();
  const rawPassword = String(body.password || '');
  const password = smtpHost.toLowerCase().includes('gmail.com')
    ? rawPassword.replace(/\s+/g, '')
    : rawPassword;
  const fromEmail = String(body.fromEmail || '').trim();
  const fromName = String(body.fromName || 'Osaka Spa').trim();
  const toEmail = String(body.toEmail || '').trim();
  const subject = String(body.subject || '').trim();
  const htmlBody = String(body.htmlBody || '');
  const plainTextBody = String(body.plainTextBody || '');

  if (!smtpHost || !fromEmail || !toEmail || !subject) {
    return res.status(400).json({
      ok: false,
      message: 'Thiếu thông tin bắt buộc (smtpHost, fromEmail, toEmail, subject).',
    });
  }

  try {
    const isImplicitSsl = useSsl && smtpPort === 465;
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: isImplicitSsl,
      requireTLS: useSsl && !isImplicitSsl,
      auth: username ? { user: username, pass: password } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 12000,
    });

    const info = await transporter.sendMail({
      from: fromName ? `"${fromName.replace(/"/g, '')}" <${fromEmail}>` : fromEmail,
      to: toEmail,
      subject,
      html: htmlBody,
      text: plainTextBody,
    });

    return res.status(200).json({
      ok: true,
      messageId: info.messageId || null,
    });
  } catch (err) {
    const msg = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
    return res.status(502).json({
      ok: false,
      message: `Vercel SMTP Relay lỗi: ${msg}`,
    });
  }
}
