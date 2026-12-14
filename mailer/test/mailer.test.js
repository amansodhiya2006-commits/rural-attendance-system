const test = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');
const { isSmtpConfigured, buildOtpMailPayload, sendOtpEmail } = require('../mailerService');

test('isSmtpConfigured validates required SMTP environment variables', () => {
  assert.equal(isSmtpConfigured({}), false);
  assert.equal(isSmtpConfigured({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'school@gmail.com' }), false);
  assert.equal(
    isSmtpConfigured({
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_PORT: '587',
      SMTP_USER: 'school@gmail.com',
      SMTP_PASS: 'app-password',
    }),
    true
  );
  assert.equal(
    isSmtpConfigured({
      SMTP_SERVICE: 'gmail',
      SMTP_USER: 'school@gmail.com',
      SMTP_PASS: 'app-password',
    }),
    true
  );
});

test('sendOtpEmail composes and dispatches OTP email via Nodemailer transport', async () => {
  const streamTransporter = nodemailer.createTransport({
    streamTransport: true,
    newline: 'unix',
    buffer: true,
  });

  const payload = buildOtpMailPayload({
    to: 'sunita@ruraledu.in',
    otp: '482910',
    userName: 'Sunita Sharma',
    expiresInMinutes: 5,
    from: 'noreply@ruraledu.in',
  });

  assert.equal(payload.to, 'sunita@ruraledu.in');
  assert.match(payload.subject, /482910/);
  assert.match(payload.text, /482910/);
  assert.match(payload.html, /482910/);

  const info = await sendOtpEmail(streamTransporter, {
    to: 'sunita@ruraledu.in',
    otp: '482910',
    userName: 'Sunita Sharma',
    expiresInMinutes: 5,
    from: 'noreply@ruraledu.in',
  });

  const rawMessage = info.message.toString('utf8');
  assert.match(rawMessage, /To: sunita@ruraledu\.in/);
  assert.match(rawMessage, /482910/);
});
