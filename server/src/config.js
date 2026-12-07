// Central place for settings. Values come from environment variables (.env file locally).
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env'), quiet: true });

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  console.error('FATAL: JWT_SECRET must be set to a long random string (32+ characters) in production.');
  process.exit(1);
}

module.exports = {
  isProduction,
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL || 'postgresql://helpdesk:helpdesk@localhost:5432/helpdesk',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me-in-production-please',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // On Render, RENDER_EXTERNAL_URL is set automatically to the site's public address.
  appUrl: process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173',
  autoCloseDays: Number(process.env.AUTO_CLOSE_DAYS) || 7,
  maxUploadMb: 5,
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || 'Campus IT Help Desk <no-reply@example.edu>',
  },
};
