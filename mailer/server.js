const http = require('http');
const path = require('path');
const dotenv = require('dotenv');

// Load root .env first (for local development), then local mailer/.env if present
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const { isSmtpConfigured, createTransporter, sendOtpEmail, sendNoticeEmail } = require('./mailerService');

const PORT = Number(process.env.MAILER_PORT || process.env.PORT || 5001);
const MAILER_SECRET = process.env.MAILER_SECRET || '';

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    return sendJson(res, 200, {
      success: true,
      service: 'rural-attendance-nodemailer',
      smtpConfigured: isSmtpConfigured(process.env),
    });
  }

  if (req.method === 'POST' && req.url === '/send-otp') {
    if (MAILER_SECRET && req.headers['x-mailer-secret'] !== MAILER_SECRET) {
      return sendJson(res, 401, { success: false, message: 'Unauthorized mailer request' });
    }

    try {
      const body = await readJsonBody(req);
      const { to, otp, userName, expiresInMinutes } = body;

      if (!to || !otp) {
        return sendJson(res, 400, { success: false, message: 'Recipient email and OTP are required' });
      }

      if (!isSmtpConfigured(process.env)) {
        return sendJson(res, 503, {
          success: false,
          message: 'SMTP credentials not configured in .env (SMTP_HOST/SMTP_SERVICE, SMTP_USER, SMTP_PASS)',
        });
      }

      const transporter = createTransporter(process.env);
      const info = await sendOtpEmail(transporter, {
        to,
        otp,
        userName,
        expiresInMinutes,
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
      });

      return sendJson(res, 200, {
        success: true,
        message: 'OTP email dispatched via Nodemailer',
        messageId: info.messageId || null,
      });
    } catch (err) {
      return sendJson(res, 500, {
        success: false,
        message: err.message || 'Failed to send email via Nodemailer',
      });
    }
  }

  if (req.method === 'POST' && req.url === '/send-notice') {
    if (MAILER_SECRET && req.headers['x-mailer-secret'] !== MAILER_SECRET) {
      return sendJson(res, 401, { success: false, message: 'Unauthorized mailer request' });
    }
    try {
      const body = await readJsonBody(req);
      if (!body.to || !body.messageText) {
        return sendJson(res, 400, { success: false, message: 'Recipient email (to) and messageText are required' });
      }
      if (!isSmtpConfigured(process.env)) {
        return sendJson(res, 503, { success: false, message: 'SMTP credentials not configured in .env' });
      }
      const transporter = createTransporter(process.env);
      const info = await sendNoticeEmail(transporter, {
        ...body,
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
      });
      return sendJson(res, 200, {
        success: true,
        message: 'Guardian notice email dispatched via Nodemailer',
        messageId: info.messageId || null,
      });
    } catch (err) {
      return sendJson(res, 500, {
        success: false,
        message: err.message || 'Failed to send guardian notice email',
      });
    }
  }

  return sendJson(res, 404, { success: false, message: 'Not found' });
});

server.listen(PORT, () => {
  const configured = isSmtpConfigured(process.env);
  console.log(`Nodemailer OTP service listening on port ${PORT} (SMTP configured: ${configured})`);
});
