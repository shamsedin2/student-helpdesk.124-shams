// Stretch goal: email notifications. If SMTP settings are not configured, emails are
// printed to the server console instead, so the app still works without an email service.
const nodemailer = require('nodemailer');
const config = require('../config');

const enabled = Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);
const transporter = enabled
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: { user: config.smtp.user, pass: config.smtp.pass },
    })
  : null;

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function layout(heading, lines, ticketId) {
  const link = `${config.appUrl}/tickets/${ticketId}`;
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;background:#f4f6fb;padding:24px">
    <div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e3e7ef">
      <div style="background:#0f2347;color:#fff;padding:18px 24px;font-weight:bold;font-size:16px">
        <span style="color:#e3b23c">&#9632;</span> Campus IT Help Desk
      </div>
      <div style="padding:24px;color:#1c2333;font-size:15px;line-height:1.5">
        <h2 style="margin:0 0 12px;font-size:18px;color:#0f2347">${escapeHtml(heading)}</h2>
        ${lines.map((l) => `<p style="margin:0 0 10px">${escapeHtml(l)}</p>`).join('')}
        <a href="${link}" style="display:inline-block;margin-top:12px;background:#e3b23c;color:#0f2347;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">View ticket #${ticketId}</a>
      </div>
    </div>
  </div>`;
}

// Fire-and-forget: a failed email must never break the request that triggered it.
function sendEmail({ to, subject, heading, lines, ticketId }) {
  if (!to) return;
  const text = `${heading}\n\n${lines.join('\n')}\n\nView ticket: ${config.appUrl}/tickets/${ticketId}`;
  if (!enabled) {
    console.log(`[email not configured] To: ${to} | ${subject}`);
    return;
  }
  transporter
    .sendMail({ from: config.smtp.from, to, subject, text, html: layout(heading, lines, ticketId) })
    .catch((err) => console.error('Email failed:', err.message));
}

module.exports = { sendEmail, emailEnabled: enabled };
