const nodemailer = require('nodemailer');

function isSmtpConfigured(env = process.env) {
  const hasHostOrService = Boolean((env.SMTP_HOST && env.SMTP_HOST.trim()) || (env.SMTP_SERVICE && env.SMTP_SERVICE.trim()));
  return Boolean(
    hasHostOrService &&
    env.SMTP_USER &&
    env.SMTP_USER.trim() &&
    env.SMTP_PASS &&
    env.SMTP_PASS.trim()
  );
}

function createTransporter(env = process.env) {
  if (!isSmtpConfigured(env)) {
    throw new Error('SMTP credentials are not configured. Set SMTP_HOST/SMTP_SERVICE, SMTP_USER, and SMTP_PASS.');
  }

  const transportConfig = env.SMTP_SERVICE && env.SMTP_SERVICE.trim()
    ? {
        service: env.SMTP_SERVICE.trim(),
        auth: {
          user: env.SMTP_USER.trim(),
          pass: env.SMTP_PASS,
        },
      }
    : {
        host: env.SMTP_HOST.trim(),
        port: Number(env.SMTP_PORT || 587),
        secure: String(env.SMTP_SECURE || 'false').toLowerCase() === 'true',
        auth: {
          user: env.SMTP_USER.trim(),
          pass: env.SMTP_PASS,
        },
      };

  return nodemailer.createTransport(transportConfig);
}

function buildOtpMailPayload({ to, otp, userName = 'User', expiresInMinutes = 5, from }) {
  const safeName = String(userName || 'User').replace(/[<>]/g, '');
  const safeOtp = String(otp || '').trim();
  const ttl = Number(expiresInMinutes || 5);

  const subject = `Adarsh Gramin Vidyalaya - Sign-In OTP: ${safeOtp}`;
  const text = [
    `Hello ${safeName},`,
    '',
    `Your 6-digit verification code for the Rural Attendance Portal is: ${safeOtp}`,
    `This code expires in ${ttl} minutes.`,
    '',
    'If you did not request this sign-in code, please ignore this email or inform your school administrator.'
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background-color: #1d4ed8; color: #ffffff; padding: 18px 24px;">
        <h2 style="margin: 0; font-size: 18px;">Adarsh Gramin Vidyalaya</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #dbeafe;">Offline-First Automated Attendance System</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.5;">
        <p style="margin-top: 0;">Hello <strong>${safeName}</strong>,</p>
        <p>Use the following 6-digit One-Time Password (OTP) to sign in to your attendance portal account:</p>
        <div style="margin: 20px 0; padding: 14px; text-align: center; background-color: #f8fafc; border: 1px dashed #93c5fd; border-radius: 8px;">
          <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #1e3a8a;">${safeOtp}</span>
        </div>
        <p style="font-size: 12px; color: #475569;">This code is valid for <strong>${ttl} minutes</strong>. Never share your OTP with anyone.</p>
      </div>
    </div>
  `.trim();

  return {
    from,
    to,
    subject,
    text,
    html,
  };
}

async function sendOtpEmail(transporter, { to, otp, userName, expiresInMinutes, from }) {
  if (!to || !otp) {
    throw new Error('Recipient email (to) and OTP are required.');
  }
  const smtpUser = process.env.SMTP_USER ? process.env.SMTP_USER.trim() : '';
  const rawFrom = (from || process.env.SMTP_FROM || smtpUser || 'no-reply@ruraledu.in').trim();
  const formattedFrom = rawFrom.includes('@')
    ? rawFrom
    : (smtpUser ? `"${rawFrom.replace(/"/g, '')}" <${smtpUser}>` : rawFrom);

  const mailOptions = buildOtpMailPayload({
    to: String(to).trim(),
    otp,
    userName,
    expiresInMinutes,
    from: formattedFrom,
  });
  return transporter.sendMail(mailOptions);
}

async function sendNoticeEmail(transporter, { to, subject, studentName, scholarNumber, className, attendancePct, thresholdPct, guardianName, messageText, noticeRef, from }) {
  if (!to || !messageText) {
    throw new Error('Recipient email (to) and notice message are required.');
  }
  const smtpUser = process.env.SMTP_USER ? process.env.SMTP_USER.trim() : '';
  const rawFrom = (from || process.env.SMTP_FROM || smtpUser || 'no-reply@ruraledu.in').trim();
  const formattedFrom = rawFrom.includes('@')
    ? rawFrom
    : (smtpUser ? `"${rawFrom.replace(/"/g, '')}" <${smtpUser}>` : rawFrom);

  const esc = (v) => String(v || '').replace(/[<>]/g, '');
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #fecaca; border-radius: 10px; overflow: hidden;">
      <div style="background-color: #b91c1c; color: #ffffff; padding: 18px 24px;">
        <h2 style="margin: 0; font-size: 18px;">Government Adarsh Rural School</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #fee2e2;">Official Low-Attendance Guardian Alert Pass • Ref: ${esc(noticeRef)}</p>
      </div>
      <div style="padding: 22px; color: #1e293b; font-size: 14px; line-height: 1.55;">
        <p style="margin-top: 0;">Dear <strong>${esc(guardianName || 'Parent / Guardian')}</strong>,</p>
        <p>This is an official attendance alert for your ward <strong>${esc(studentName)}</strong> (Scholar No: <strong>${esc(scholarNumber)}</strong>, Class: <strong>${esc(className)}</strong>).</p>
        <div style="margin: 14px 0; padding: 12px 14px; background-color: #fef2f2; border-left: 4px solid #dc2626; border-radius: 6px;">
          <div><strong>Current Attendance:</strong> ${esc(attendancePct)}% (Required Minimum: ${esc(thresholdPct)}%)</div>
        </div>
        <p style="background-color: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; white-space: pre-line;">${esc(messageText)}</p>
        <p style="font-size: 12px; color: #475569;">Please meet the class teacher or Principal at the earliest to ensure regular attendance.</p>
      </div>
    </div>
  `.trim();

  return transporter.sendMail({
    from: formattedFrom,
    to: String(to).trim(),
    subject: subject || `Low Attendance Notice (${esc(scholarNumber)}) - Government Adarsh Rural School`,
    text: messageText,
    html,
  });
}

module.exports = {
  isSmtpConfigured,
  createTransporter,
  buildOtpMailPayload,
  sendOtpEmail,
  sendNoticeEmail,
};
