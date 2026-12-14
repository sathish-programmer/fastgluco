import nodemailer from 'nodemailer';
import { signUploadUrl } from '../utils/signedUploads';
import fs from 'fs';
import path from 'path';
import { PaymentGatewayConfig } from '../models/PaymentGatewayConfig';
import { SentEmailLog } from '../models/SentEmailLog';
import { User } from '../models/User';
import { QUEUE_NAMES, tryAdd } from '../queues/bull';

/** For logs only: "sathish@gmail.com" -> "sa***@gmail.com" (lists are masked per address). */
const maskEmail = (value: unknown): string =>
  String(value ?? '')
    .split(',')
    .map((addr) => {
      const a = addr.trim();
      const at = a.lastIndexOf('@');
      if (at < 1) return a ? '***' : '';
      return `${a.slice(0, Math.min(2, at))}***${a.slice(at)}`;
    })
    .join(', ');

// Configure transporter using SMTP environment variables
// Pooled transport: reuses SMTP connections and rate-limits bursts (e.g. cron reminders)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp-relay.brevo.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  pool: true,
  maxConnections: 5,
  maxMessages: 100,
  rateDelta: 1000,
  rateLimit: 10,
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || ''
  }
});

const originalSendMail = transporter.sendMail.bind(transporter);

function inferEmailCategory(subject: string, mailOptions: any): 'OTP' | 'SUBSCRIPTION' | 'AUTOPAY' | 'APPOINTMENT' | 'LAB' | 'SHOP_ORDER' | 'ACCOUNT_SECURITY' | 'WELCOME' | 'SYSTEM' | 'GENERAL' {
  if (mailOptions?.category) return mailOptions.category;
  const s = (subject || '').toLowerCase();
  if (s.includes('otp') || s.includes('verification code') || s.includes('verify your email')) return 'OTP';
  if (s.includes('autopay')) return 'AUTOPAY';
  if (s.includes('invoice') || s.includes('subscription')) return 'SUBSCRIPTION';
  if (s.includes('appointment') || s.includes('doctor') || s.includes('consultation')) return 'APPOINTMENT';
  if (s.includes('lab') || s.includes('blood test') || s.includes('screening')) return 'LAB';
  if (s.includes('order') || s.includes('shipment') || s.includes('delivery') || s.includes('receipt')) return 'SHOP_ORDER';
  if (s.includes('quarantine') || s.includes('deletion') || s.includes('password') || s.includes('security')) return 'ACCOUNT_SECURITY';
  if (s.includes('welcome')) return 'WELCOME';
  return 'GENERAL';
}

async function logSentEmail(
  mailOptions: any,
  status: 'SENT' | 'FAILED',
  info?: any,
  errorMessage?: string,
  attempts: number = 1
) {
  try {
    const rawTo = mailOptions.to;
    const recipient = Array.isArray(rawTo) ? rawTo.join(', ') : (typeof rawTo === 'string' ? rawTo : String(rawTo || ''));
    const cleanEmail = recipient.split(',')[0].trim().replace(/^.*<([^>]+)>.*$/, '$1').toLowerCase();

    let userId = mailOptions.userId;
    let recipientName = mailOptions.recipientName;

    if (!userId && cleanEmail) {
      const user = await User.findOne({ email: cleanEmail }).select('_id name').lean();
      if (user) {
        userId = user._id;
        if (!recipientName) recipientName = user.name;
      }
    }

    const attachmentNames = Array.isArray(mailOptions.attachments)
      ? mailOptions.attachments.map((a: any) => a.filename || 'attachment')
      : [];

    await SentEmailLog.create({
      recipient: cleanEmail || recipient,
      recipientName: recipientName || undefined,
      userId: userId || undefined,
      sender: mailOptions.from || process.env.MAIL_FROM_ADDRESS || 'support@mitoreboot.in',
      subject: mailOptions.subject || 'No Subject',
      htmlBody: mailOptions.html || mailOptions.text || '',
      textBody: mailOptions.text || undefined,
      category: inferEmailCategory(mailOptions.subject, mailOptions),
      status,
      messageId: info?.messageId || undefined,
      gatewayResponse: info?.response || undefined,
      errorMessage: errorMessage || undefined,
      attempts,
      hasAttachments: attachmentNames.length > 0,
      attachmentNames,
      metadata: mailOptions.metadata || undefined,
      sentAt: new Date()
    });
  } catch (logErr) {
    console.error('[EmailService] Failed to record SentEmailLog:', logErr);
  }
}

// Define retry/logger wrapper for centralized email sending
transporter.sendMail = (async (mailOptions: any, callback?: any) => {
  const maxRetries = 3;
  let attempt = 0;
  
  const defaultFromAddress = process.env.MAIL_FROM_ADDRESS;
  const defaultFromName = process.env.MAIL_FROM_NAME;
  
  if (!defaultFromAddress || !defaultFromName) {
    const err = new Error('SMTP Configuration Error: MAIL_FROM_ADDRESS or MAIL_FROM_NAME is not set.');
    console.error(err.message);
    if (callback) callback(err);
    throw err;
  }

  // Rewrite sender address to use the verified MAIL_FROM_ADDRESS to prevent Brevo from dropping the email
  if (mailOptions.from) {
    const match = mailOptions.from.match(/^"([^"]+)"\s*<([^>]+)>/) || mailOptions.from.match(/^([^<]+)<([^>]+)>/);
    if (match) {
      const displayName = match[1].trim().replace(/^"+|"+$/g, '');
      mailOptions.from = `"${displayName}" <${defaultFromAddress}>`;
    } else {
      mailOptions.from = `"${defaultFromName}" <${defaultFromAddress}>`;
    }
  } else {
    mailOptions.from = `"${defaultFromName}" <${defaultFromAddress}>`;
  }

  while (attempt < maxRetries) {
    try {
      attempt++;
      const info = await originalSendMail(mailOptions);
      console.log(`[EmailService] Email sent successfully to ${maskEmail(mailOptions.to)}. MessageId: ${info.messageId}`);
      // Asynchronously log to SentEmailLog for administrative visibility
      logSentEmail(mailOptions, 'SENT', info, undefined, attempt).catch(() => {});
      if (callback) callback(null, info);
      return info;
    } catch (err: any) {
      console.error(`[EmailService] SMTP send attempt ${attempt} failed to ${mailOptions.to}. Error: ${err.message || err}`);
      if (attempt >= maxRetries) {
        logSentEmail(mailOptions, 'FAILED', undefined, err.message || String(err), attempt).catch(() => {});
        if (callback) callback(err);
        throw err;
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }
}) as any;

export const generateEmailFooterHtml = (appName: string = 'Mito_Reboot'): string => {
  const cleanAppName = appName || 'Mito_Reboot';
  const smartPlayStoreLink = 'https://api.mitoreboot.in/open-app?store=google';
  const smartAppStoreLink = 'https://api.mitoreboot.in/open-app?store=apple';
  const websiteUrl = 'https://www.mitoreboot.in';
  const privacyUrl = 'https://www.mitoreboot.in/privacy-policy.html';
  const termsUrl = 'https://www.mitoreboot.in/terms-and-conditions.html';
  const supportUrl = 'https://www.mitoreboot.in/#contact';

  return `
      <!-- ==================== MODERN COMPACT EMAIL FOOTER (INDmoney Clean Style) ==================== -->
      <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 22px 20px 20px; text-align: center; color: #475569; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <!-- 1. App Download Header & Badges -->
        <p style="margin: 0 0 3px 0; font-size: 14px; font-weight: 800; color: #0f172a; letter-spacing: -0.2px;">
          Get the ${cleanAppName} app!
        </p>
        <p style="margin: 0 0 12px 0; font-size: 11.5px; font-weight: 500; color: #64748b;">
          Available in the App Store or Google Play
        </p>

        <!-- Store Badges Table (side-by-side, 32px height) -->
        <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin: 0 auto 14px;">
          <tr>
            <td align="center" valign="middle" style="padding: 0 4px;">
              <a href="${smartPlayStoreLink}" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block;">
                <img src="https://upload.wikimedia.org/wikipedia/commons/7/78/Google_Play_Store_badge_EN.svg" alt="Get it on Google Play" height="32" style="height: 32px; width: auto; border: 0; display: block;" />
              </a>
            </td>
            <td align="center" valign="middle" style="padding: 0 4px;">
              <a href="${smartAppStoreLink}" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block;">
                <img src="https://upload.wikimedia.org/wikipedia/commons/3/3c/Download_on_the_App_Store_Badge.svg" alt="Download on the App Store" height="32" style="height: 32px; width: auto; border: 0; display: block;" />
              </a>
            </td>
          </tr>
        </table>

        <!-- Subtle Hairline Separator -->
        <div style="height: 1px; background-color: #e2e8f0; max-width: 440px; margin: 0 auto 12px;"></div>

        <!-- 2. High-Contrast Navigation Links (INDmoney style) -->
        <p style="margin: 0 0 10px 0; font-size: 11.5px; font-weight: 700; color: #0f172a; line-height: 1.4;">
          <a href="${privacyUrl}" target="_blank" rel="noopener noreferrer" style="color: #0f172a !important; text-decoration: none !important; font-weight: 700;">Privacy Policy</a>
          <span style="color: #cbd5e1; margin: 0 7px;">&bull;</span>
          <a href="${termsUrl}" target="_blank" rel="noopener noreferrer" style="color: #0f172a !important; text-decoration: none !important; font-weight: 700;">Terms &amp; Conditions</a>
          <span style="color: #cbd5e1; margin: 0 7px;">&bull;</span>
          <a href="${supportUrl}" target="_blank" rel="noopener noreferrer" style="color: #0f172a !important; text-decoration: none !important; font-weight: 700;">Support</a>
          <span style="color: #cbd5e1; margin: 0 7px;">&bull;</span>
          <a href="${websiteUrl}" target="_blank" rel="noopener noreferrer" style="color: #0f172a !important; text-decoration: none !important; font-weight: 700;">Website</a>
        </p>

        <!-- 3. Social Media Connect Icons (18px neat icons) -->
        <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin: 0 auto 12px;">
          <tr>
            <td align="center" valign="middle" style="padding: 0 4px;">
              <a href="https://www.instagram.com/mitoreboot" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block;">
                <img src="https://cdn-icons-png.flaticon.com/512/174/174855.png" alt="Instagram" width="18" height="18" style="display: block; width: 18px; height: 18px; border: 0; opacity: 0.75;" />
              </a>
            </td>
            <td align="center" valign="middle" style="padding: 0 4px;">
              <a href="https://www.linkedin.com/company/mitoreboot" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block;">
                <img src="https://cdn-icons-png.flaticon.com/512/174/174857.png" alt="LinkedIn" width="18" height="18" style="display: block; width: 18px; height: 18px; border: 0; opacity: 0.75;" />
              </a>
            </td>
            <td align="center" valign="middle" style="padding: 0 4px;">
              <a href="https://www.youtube.com/@mitoreboot" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block;">
                <img src="https://cdn-icons-png.flaticon.com/512/174/174883.png" alt="YouTube" width="18" height="18" style="display: block; width: 18px; height: 18px; border: 0; opacity: 0.75;" />
              </a>
            </td>
            <td align="center" valign="middle" style="padding: 0 4px;">
              <a href="https://twitter.com/mitoreboot" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block;">
                <img src="https://cdn-icons-png.flaticon.com/512/5969/5969020.png" alt="X" width="18" height="18" style="display: block; width: 18px; height: 18px; border: 0; opacity: 0.75;" />
              </a>
            </td>
          </tr>
        </table>

        <!-- 4. Company & Regulatory Details (Compact micro typography) -->
        <p style="margin: 0; font-weight: 700; color: #475569; font-size: 11px; letter-spacing: 0.2px;">
          MITOREBOOT PRIVATE LIMITED
        </p>
        <p class="footer-address" style="margin: 2px 0 0 0; font-size: 10px; color: #64748b; line-height: 1.4;">
          No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore- 560004, Karnataka
        </p>
        <p style="margin: 5px 0 0 0; font-size: 10px; color: #94a3b8; line-height: 1.4;">
          &copy; ${new Date().getFullYear()} ${cleanAppName} &bull; Preventive Lifestyle App. All rights reserved.<br />
          You are receiving this email because you are a registered user of ${cleanAppName}.
        </p>
      </div>
  `;
};

export const generateEmailTemplatePublic = (title: string, contentHTML: string, appName: string = 'Mito_Reboot', appTagline: string = '') => generateEmailTemplate(title, contentHTML, appName, appTagline);

const generateEmailTemplate = (title: string, contentHTML: string, appName: string = 'Mito_Reboot', appTagline: string = '') => {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="format-detection" content="telephone=no, address=no, email=no, date=no">
  <style>
    /* Prevent Gmail, iOS Mail, Apple Mail, and Outlook from auto-linking addresses in blue */
    a[x-apple-data-detectors] {
      color: inherit !important;
      text-decoration: none !important;
      font-size: inherit !important;
      font-family: inherit !important;
      font-weight: inherit !important;
      line-height: inherit !important;
    }
    u + #body a {
      color: inherit !important;
      text-decoration: none !important;
      font-size: inherit !important;
      font-family: inherit !important;
      font-weight: inherit !important;
      line-height: inherit !important;
    }
    .footer-address, .footer-address a, .footer-address font {
      color: #64748b !important;
      text-decoration: none !important;
    }
  </style>
</head>
<body id="body" style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 0; -webkit-font-smoothing: antialiased;">
  <div style="padding: 20px;">
    <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
      <div style="background-color: #2563eb; padding: 30px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.5px;">&hearts; ${appName}</h1>
        ${appTagline ? `<div style="color: #bfdbfe; font-size: 14px; font-weight: 500; margin-top: 6px;">${appTagline}</div>` : ''}
      </div>
      <div style="padding: 40px 30px; color: #334155; line-height: 1.6; font-size: 16px;">
        <h2 style="color: #0f172a; font-size: 22px; font-weight: 700; margin-top: 0; margin-bottom: 20px;">${title}</h2>
        ${contentHTML}
      </div>
      ${generateEmailFooterHtml(appName)}
    </div>
  </div>
</body>
</html>
  `;
};

interface ShopCoBrandedTemplateParams {
  vendorName: string;
  vendorLogoUrl?: string;
  appLogoUrl?: string;
  categoryTag: string;
  heading: string;
  displayOrderId: string;
  mainMessage: string;
  statusBadgeText: string;
  statusBadgeColor?: 'emerald' | 'indigo' | 'amber' | 'blue' | 'rose';
  statusRightText?: string;
  summaryRows: Array<{ label: string; value: string }>;
  itemsList?: Array<{ name: string; qty: number; price?: number }>;
  buttonText?: string;
  buttonUrl?: string;
  additionalNote?: string;
}

export const generateShopCoBrandedEmailTemplate = ({
  vendorName,
  vendorLogoUrl,
  appLogoUrl,
  categoryTag,
  heading,
  displayOrderId,
  mainMessage,
  statusBadgeText,
  statusBadgeColor = 'emerald',
  statusRightText,
  summaryRows,
  itemsList,
  buttonText,
  buttonUrl,
  additionalNote
}: ShopCoBrandedTemplateParams): string => {
  const badgeStyles = {
    emerald: { bg: '#f0fdf4', text: '#15803d', border: '#bbf7d0', dot: '#22c55e' },
    indigo: { bg: '#eef2ff', text: '#4338ca', border: '#c7d2fe', dot: '#6366f1' },
    amber: { bg: '#fffbeb', text: '#b45309', border: '#fde68a', dot: '#f59e0b' },
    blue: { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', dot: '#3b82f6' },
    rose: { bg: '#fff1f2', text: '#be123c', border: '#fecdd3', dot: '#f43f5e' }
  }[statusBadgeColor] || { bg: '#f0fdf4', text: '#15803d', border: '#bbf7d0', dot: '#22c55e' };

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="format-detection" content="telephone=no, address=no, email=no, date=no">
  <style>
    a[x-apple-data-detectors] {
      color: inherit !important;
      text-decoration: none !important;
      font-size: inherit !important;
      font-family: inherit !important;
      font-weight: inherit !important;
      line-height: inherit !important;
    }
    u + #body a {
      color: inherit !important;
      text-decoration: none !important;
      font-size: inherit !important;
      font-family: inherit !important;
      font-weight: inherit !important;
      line-height: inherit !important;
    }
  </style>
</head>
<body id="body" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased;">
  <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
    
    <!-- Top Co-Branded Header: Mito_Reboot FIRST, then Vendor -->
    <div style="text-align: center; padding: 24px 20px 20px; border-bottom: 2px solid #ecfdf5; background: #ffffff;">
      <div style="font-size: 10px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #64748b; margin-bottom: 14px;">IN PARTNERSHIP WITH</div>
      <table align="center" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
        <tr>
          <!-- 1. Mito_Reboot Logo & Name FIRST -->
          <td align="center" valign="middle" style="padding-right: 14px;">
            <table border="0" cellpadding="0" cellspacing="0">
              <tr>
                ${appLogoUrl ? `
                  <td valign="middle" style="padding-right: 8px;">
                    <img src="${appLogoUrl}" alt="Mito_Reboot" height="34" width="34" style="height: 34px; width: 34px; border-radius: 8px; display: inline-block; vertical-align: middle; border: 0;" />
                  </td>
                ` : ''}
                <td valign="middle" style="font-size: 19px; font-weight: 900; color: #4338ca; letter-spacing: -0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                  Mito_Reboot
                </td>
              </tr>
            </table>
          </td>
          <!-- Separator &times; -->
          <td align="center" valign="middle" style="color: #94a3b8; font-size: 20px; font-weight: 300; padding: 0 4px; line-height: 1;">
            &times;
          </td>
          <!-- 2. Vendor Logo / Details SECOND -->
          <td align="center" valign="middle" style="padding-left: 14px;">
            ${vendorLogoUrl ? `
              <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto; display: inline-table;">
                <tr>
                  <td align="center" valign="middle" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 3px 8px;">
                    <img src="${vendorLogoUrl}" alt="${vendorName}" height="32" style="height: 32px; max-height: 36px; max-width: 140px; width: auto; object-fit: contain; display: block; border: 0;" />
                  </td>
                </tr>
              </table>
            ` : `
              <span style="font-size: 17px; font-weight: 900; color: #15803d; letter-spacing: -0.3px;">🌱 ${vendorName}</span>
            `}
          </td>
        </tr>
      </table>
    </div>

    <!-- Title Section -->
    <div style="padding: 28px 28px 16px; text-align: center; background: #ffffff;">
      <div style="display: inline-block; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; color: ${badgeStyles.text}; background: ${badgeStyles.bg}; border: 1px solid ${badgeStyles.border}; padding: 4px 12px; border-radius: 9999px; margin-bottom: 12px;">
        ${categoryTag}
      </div>
      <h1 style="font-size: 22px; font-weight: 800; color: #0f172a; margin: 0 0 6px; letter-spacing: -0.5px;">
        ${heading}
      </h1>
      <div style="font-size: 12px; font-weight: 700; color: #64748b; font-family: monospace;">
        Order #${displayOrderId}
      </div>
    </div>

    <!-- Main Message -->
    <div style="padding: 0 28px 20px; color: #334155; font-size: 15px; line-height: 1.6;">
      ${mainMessage}
    </div>

    <!-- Status Badge Card -->
    <div style="margin: 0 28px 20px; background: ${badgeStyles.bg}; border: 1px solid ${badgeStyles.border}; border-radius: 12px; padding: 12px 16px;">
      <table style="width: 100%;">
        <tr>
          <td style="font-size: 12px; font-weight: 700; color: ${badgeStyles.text};">
            <span style="display: inline-block; width: 8px; height: 8px; background-color: ${badgeStyles.dot}; border-radius: 50%; margin-right: 6px;"></span>
            Status: ${statusBadgeText}
          </td>
          <td style="font-size: 12px; font-weight: 600; color: ${badgeStyles.text}; text-align: right;">
            ${statusRightText || 'Confirmed'}
          </td>
        </tr>
      </table>
    </div>

    <!-- Summary Details Table -->
    <div style="margin: 0 28px 24px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        ${summaryRows.map((row, idx) => `
          <tr style="border-bottom: ${idx < summaryRows.length - 1 ? '1px solid #e2e8f0' : 'none'};">
            <td style="padding: 12px 16px; color: #64748b; font-weight: 700; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; width: 38%;">${row.label}</td>
            <td style="padding: 12px 16px; color: #0f172a; font-weight: 700; text-align: right;">${row.value}</td>
          </tr>
        `).join('')}
      </table>
    </div>

    <!-- Items List if present -->
    ${itemsList && itemsList.length > 0 ? `
      <div style="margin: 0 28px 24px; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; background: #ffffff;">
        <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 10px;">
          Items in this Package (${itemsList.reduce((acc, i) => acc + (i.qty || 1), 0)} items)
        </div>
        ${itemsList.map(item => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px;">
            <span style="color: #1e293b; font-weight: 600;">${item.name} &times; ${item.qty}</span>
            ${item.price ? `<span style="color: #0f172a; font-weight: 700;">₹${(item.price * item.qty).toFixed(2)}</span>` : ''}
          </div>
        `).join('')}
      </div>
    ` : ''}

    <!-- Call to Action Button -->
    ${buttonText && buttonUrl ? `
      <div style="text-align: center; margin: 0 28px 24px;">
        <a href="${buttonUrl}" style="background-color: #15803d; color: #ffffff; text-decoration: none; padding: 13px 32px; border-radius: 10px; font-weight: 800; font-size: 14px; display: inline-block; box-shadow: 0 4px 10px rgba(21, 128, 61, 0.2);">
          ${buttonText}
        </a>
      </div>
    ` : ''}

    ${additionalNote ? `
      <div style="padding: 0 28px 20px; font-size: 12px; color: #64748b; line-height: 1.5; text-align: center;">
        ${additionalNote}
      </div>
    ` : ''}

    <!-- Help & Assistance Line -->
    <div style="padding: 0 28px 24px; font-size: 12px; color: #64748b; text-align: center; line-height: 1.5;">
      Questions about this order? Reply directly to this email or contact support at <a href="mailto:support@mitoreboot.in" style="color: #4338ca; text-decoration: underline; font-weight: 600;">support@mitoreboot.in</a> &mdash; we're here to help.
    </div>

    <!-- Official Partnership Footer -->
    <div style="background-color: #f8fafc; padding: 18px 24px; text-align: center; color: #94a3b8; font-size: 11px; border-top: 1px solid #f1f5f9; line-height: 1.6;">
      <p style="margin: 0;">This order update is delivered via the <strong>MitoReboot &times; ${vendorName}</strong> fulfillment network.</p>
    </div>

    ${generateEmailFooterHtml('Mito_Reboot')}

  </div>
</body>
</html>
  `;
};

export class EmailService {
  /**
   * Verifies SMTP connection to Brevo on application startup
   */
  public static async verifyConnection(): Promise<boolean> {
    const requiredEnvVars = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM_NAME', 'MAIL_FROM_ADDRESS'];
    const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);
    if (missing.length > 0) {
      throw new Error(`SMTP Configuration Error: Missing required environment variables: ${missing.join(', ')}`);
    }

    try {
      await transporter.verify();
      console.log('✓ Brevo SMTP connected');
      return true;
    } catch (err: any) {
      console.error('✗ Brevo SMTP connection failed');
      console.error('Error details:', err.message || err);
      return false;
    }
  }

  /**
   * Generic sendEmail method
   */
  public static async sendEmail(params: { to: string; subject: string; html: string; text?: string; from?: string; attachments?: any[] }) {
    return transporter.sendMail({
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
      from: params.from,
      attachments: params.attachments
    });
  }

  // In-process memo (per PM2 worker) so every email doesn't hit PaymentGatewayConfig.
  // Admin branding changes take up to BRANDING_TTL_MS to appear in emails.
  private static brandingCache: { value: { appName: string; appTagline: string }; expiresAt: number } | null = null;
  private static readonly BRANDING_TTL_MS = 5 * 60 * 1000;

  private static async getBranding() {
    const now = Date.now();
    if (EmailService.brandingCache && EmailService.brandingCache.expiresAt > now) {
      return { ...EmailService.brandingCache.value };
    }
    const config = await PaymentGatewayConfig.findOne().select('appName appTagline').lean();
    const value = {
      appName: config?.appName || 'Mito_Reboot',
      appTagline: config?.appTagline || 'Preventive Lifestyle App'
    };
    EmailService.brandingCache = { value, expiresAt: now + EmailService.BRANDING_TTL_MS };
    return { ...value };
  }

  /** Public alias used by cron jobs */
  public static async getBrandingPublic() {
    return EmailService.getBranding();
  }

  /** Send an arbitrary HTML email — used by cron reminders */
  public static async sendRawEmail(to: string, subject: string, html: string, from?: string) {
    const { appName } = await EmailService.getBranding();
    await transporter.sendMail({
      from: from || `"${appName}" <support@mitoreboot.in>`,
      to,
      subject,
      html
    });
  }

  /**
   * Send Welcome Email
   */
  public static async sendWelcomeEmail(email: string, name: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const config = await PaymentGatewayConfig.findOne();
    const enableSubscriptions = config ? config.enableSubscriptions !== false : true;

    const html = generateEmailTemplate(`Welcome to ${appName}!`, `
      <p>Hi ${name},</p>
      <p>We are thrilled to have you on board! ${appName} is your ${appTagline || 'Preventive Lifestyle App'}, designed to give you unparalleled insights into your health and metabolic well-being.</p>
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #22c55e; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #166534; font-weight: 600;">Getting Started:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #15803d; padding-left: 20px;">
          <li>Log in to the app to set up your profile.</li>
          ${enableSubscriptions ? '<li>Choose a subscription plan to unlock full features.</li>' : ''}
          <li>Upload your Abbott CGM report to see your analysis!</li>
        </ul>
      </div>
      <p style="margin-top: 24px;"><a href="https://api.mitoreboot.in/open-app?screen=home" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Open ${appName} App</a></p>
      <p style="color: #64748b; font-size: 13px; margin-top: 16px;">If you have any questions, feel free to contact our support team at support@mitoreboot.in.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName}" <support@mitoreboot.in>`, to: email, subject: `Welcome to ${appName}!`, html }); } catch (err) { console.error(err); }
  }

  public static getSmtpProviderName(): string {
    const host = (process.env.SMTP_HOST || '').toLowerCase();
    if (host.includes('titan') || host.includes('godaddy') || host.includes('secureserver')) {
      return 'titan_godaddy_smtp';
    }
    if (host.includes('brevo') || host.includes('sendinblue')) {
      return 'brevo_smtp';
    }
    if (host.includes('gmail') || host.includes('google')) {
      return 'google_smtp';
    }
    return host ? `smtp_${host.replace(/[^a-z0-9]/g, '_')}` : 'titan_godaddy_smtp';
  }

  /**
   * Send OTP Verification Email
   */
  public static async sendOtpEmail(email: string, otpCode: string): Promise<{
    success: boolean;
    provider: string;
    messageId?: string;
    response?: string;
    error?: string;
  }> {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate(`Your Verification Code`, `
      <p>Hello,</p>
      <p>Please use the following 6-digit verification code to sign in to your ${appName} account.</p>
      <div style="background-color: #f1f5f9; padding: 24px; text-align: center; border-radius: 12px; margin: 30px 0; border: 2px dashed #cbd5e1;">
        <span style="font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #1e293b;">${otpCode}</span>
      </div>
      <p>This code is valid for 10 minutes. If you did not request this, please ignore this email.</p>
    `, appName, appTagline);
    
    const provider = EmailService.getSmtpProviderName();
    try { 
      const info: any = await transporter.sendMail({ 
        from: `"${appName} Security" <support@mitoreboot.in>`, 
        to: email, 
        subject: `${otpCode} is your ${appName} verification code`, 
        html,
        metadata: { otpCode, category: 'OTP' }
      } as any); 
      console.log(`[EmailService] OTP email sent successfully to ${maskEmail(email)} via ${provider}. MessageId: ${info?.messageId || 'ok'}`);
      return {
        success: true,
        provider,
        messageId: info?.messageId || 'delivered',
        response: info?.response || 'Accepted by SMTP server'
      };
    } catch (err: any) { 
      console.error('[EmailService] Failed to send OTP email via SMTP:', err); 
      return {
        success: false,
        provider,
        error: err?.message || String(err)
      };
    }
  }

  /**
   * Send Subscription Invoice and Details
   */
  public static async sendSubscriptionInvoiceEmail(
    email: string,
    name: string,
    planName: string,
    amount: number,
    currency: 'INR' | 'USD' = 'INR',
    pdfBuffer?: Buffer,
    invoiceNumber?: string,
    periodDetails?: {
      startDate?: Date | string;
      endDate?: Date | string;
      billingCycle?: string;
    }
  ) {
    const { appName, appTagline } = await EmailService.getBranding();
    const symbol = currency === 'USD' ? '$' : '₹';

    const formatDate = (d: any) => {
      if (!d) return 'N/A';
      try {
        const date = new Date(d);
        return date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });
      } catch {
        return String(d);
      }
    };

    const cycleText = periodDetails?.billingCycle === 'yearly'
      ? 'Annual (1 Year)'
      : (periodDetails?.billingCycle === 'monthly' ? 'Monthly (30 Days)' : 'Active Plan');
    const startStr = periodDetails?.startDate ? formatDate(periodDetails.startDate) : formatDate(new Date());
    const endStr = periodDetails?.endDate ? formatDate(periodDetails.endDate) : 'N/A';

    const html = generateEmailTemplate('Payment Confirmation', `
      <p>Hi ${name},</p>
      <p>Thank you for subscribing to the <strong>${planName}</strong> plan.</p>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px; margin: 24px 0;">
        <p style="margin: 0 0 14px 0; font-size: 13px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700;">Subscription & Billing Details</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #475569;">Plan:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700; text-align: right;">${planName}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;">Billing Cycle:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600; text-align: right;">${cycleText}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;">Start Date:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600; text-align: right;">${startStr}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;">Subscription Period End (Valid Till):</td>
            <td style="padding: 6px 0; color: #16a34a; font-weight: 700; text-align: right;">${endStr}</td>
          </tr>
          <tr style="border-top: 1px solid #e2e8f0;">
            <td style="padding: 10px 0 0 0; color: #475569; font-weight: 700;">Amount Processed:</td>
            <td style="padding: 10px 0 0 0; color: #1d4ed8; font-weight: 800; font-size: 16px; text-align: right;">${symbol}${amount.toFixed(2)}</td>
          </tr>
        </table>
      </div>
      <p>We have attached your official invoice PDF (<strong>${invoiceNumber || 'Invoice'}</strong>) to this email with full billing and subscription period breakdown.</p>
      <p>You can also view your complete invoice details and manage your subscription anytime in your ${appName} Profile under "Billing".</p>
      <p>Enjoy your premium features!</p>
    `, appName, appTagline);

    const mailOptions: any = {
      from: `"${appName} Billing" <support@mitoreboot.in>`,
      to: email,
      subject: `Your ${appName} Subscription Confirmed (${planName})`,
      html
    };

    if (pdfBuffer && invoiceNumber) {
      mailOptions.attachments = [
        {
          filename: `Invoice-${invoiceNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf'
        }
      ];
    }

    try { await transporter.sendMail(mailOptions); } catch (err) { console.error(err); }
  }

  /**
   * Send Plan Change Email
   */
  public static async sendPlanChangeEmail(email: string, name: string, newPlanName: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Subscription Updated', `
      <p>Hi ${name},</p>
      <p>Your subscription has been successfully updated to the <strong>${newPlanName}</strong> plan.</p>
      <p>Your new features are available immediately! You can manage your billing cycle and view upcoming charges in your Profile.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Billing" <support@mitoreboot.in>`, to: email, subject: `Your ${appName} Subscription has been Updated`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Subscription Cancellation Email
   */
  public static async sendCancellationEmail(email: string, name: string, endDate: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Subscription Cancelled', `
      <p>Hi ${name},</p>
      <p>We've received your request to cancel your ${appName} subscription. We're sorry to see you go!</p>
      <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #92400e;">Your account will retain premium access until the end of your current billing cycle on <strong>${new Date(endDate).toLocaleDateString()}</strong>.</p>
      </div>
      <p>If you change your mind, you can always reactivate your subscription from your Profile.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Billing" <support@mitoreboot.in>`, to: email, subject: `${appName} Subscription Cancellation`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send AutoPay Enabled Confirmation Email
   */
  public static async sendAutoPayEnabledEmail(
    email: string,
    name: string,
    planName: string,
    recurringAmount: number,
    billingCycle: string,
    nextBillingDate: Date | string
  ) {
    const { appName, appTagline } = await EmailService.getBranding();
    const formattedDate = new Date(nextBillingDate).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const html = generateEmailTemplate('AutoPay Activated', `
      <p>Hi ${name},</p>
      <p>AutoPay (recurring payments) has been successfully activated for your <strong>${planName}</strong> subscription.</p>
      <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-left: 4px solid #10b981; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #065f46; font-weight: 600;">AutoPay Mandate Details:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #047857; padding-left: 20px;">
          <li><strong>Plan:</strong> ${planName}</li>
          <li><strong>Billing Cycle:</strong> ${billingCycle === 'yearly' ? 'Yearly' : 'Monthly'}</li>
          <li><strong>Recurring Amount:</strong> ₹${recurringAmount.toFixed(2)}</li>
          <li><strong>Next Scheduled Charge:</strong> ${formattedDate}</li>
        </ul>
      </div>
      <p style="color: #64748b; font-size: 13px;">You will receive an invoice after each successful automatic deduction. You can manage or disable AutoPay anytime from your Subscription settings in the app.</p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName} Billing" <support@mitoreboot.in>`,
        to: email,
        subject: `AutoPay Enabled for your ${appName} Subscription`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Error sending AutoPay enabled email:', err);
    }
  }

  /**
   * Send AutoPay Disabled Email
   */
  public static async sendAutoPayDisabledEmail(
    email: string,
    name: string,
    planName: string,
    expiryDate: Date | string
  ) {
    const { appName, appTagline } = await EmailService.getBranding();
    const formattedExpiry = new Date(expiryDate).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const html = generateEmailTemplate('AutoPay Cancelled', `
      <p>Hi ${name},</p>
      <p>AutoPay has been turned off for your <strong>${planName}</strong> subscription.</p>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #64748b; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #1e293b; font-weight: 600;">Your Subscription Remains Active</p>
        <p style="margin: 6px 0 0 0; color: #475569; font-size: 13px;">
          Your current paid subscription remains fully active until <strong>${formattedExpiry}</strong>. No future recurring deductions will be made to your payment method.
        </p>
      </div>
      <p style="color: #64748b; font-size: 13px;">You can re-enable AutoPay anytime before or after your subscription ends from the Subscription page in the app.</p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName} Billing" <support@mitoreboot.in>`,
        to: email,
        subject: `AutoPay Cancelled for your ${appName} Subscription`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Error sending AutoPay disabled email:', err);
    }
  }

  /**
   * Send AutoPay Renewal Success Email
   */
  public static async sendAutoPayRenewalSuccessEmail(
    email: string,
    name: string,
    planName: string,
    amount: number,
    newExpiryDate: Date | string
  ) {
    const { appName, appTagline } = await EmailService.getBranding();
    const formattedExpiry = new Date(newExpiryDate).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const html = generateEmailTemplate('Subscription Auto-Renewed', `
      <p>Hi ${name},</p>
      <p>Great news! Your <strong>${planName}</strong> subscription has been successfully auto-renewed.</p>
      <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-left: 4px solid #10b981; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #065f46; font-weight: 600;">Renewal Summary:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #047857; padding-left: 20px;">
          <li><strong>Plan:</strong> ${planName}</li>
          <li><strong>Amount Paid:</strong> ₹${amount.toFixed(2)}</li>
          <li><strong>New Validity Until:</strong> ${formattedExpiry}</li>
        </ul>
      </div>
      <p style="color: #64748b; font-size: 13px;">Your invoice is available for download in the ${appName} app under Billing History.</p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName} Billing" <support@mitoreboot.in>`,
        to: email,
        subject: `Subscription Successfully Renewed - ${appName}`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Error sending renewal success email:', err);
    }
  }

  /**
   * Send AutoPay Payment Failed Email
   */
  public static async sendAutoPayPaymentFailedEmail(
    email: string,
    name: string,
    planName: string,
    amount: number,
    failureReason: string
  ) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('⚠️ AutoPay Payment Failed', `
      <p>Hi ${name},</p>
      <p>We were unable to process the automatic recurring payment for your <strong>${planName}</strong> subscription.</p>
      <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #ef4444; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #991b1b; font-weight: 600;">Payment Attempt Details:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #b91c1c; padding-left: 20px;">
          <li><strong>Plan:</strong> ${planName}</li>
          <li><strong>Attempted Amount:</strong> ₹${amount.toFixed(2)}</li>
          <li><strong>Reason:</strong> ${failureReason || 'Card declined or insufficient balance'}</li>
        </ul>
      </div>
      <p style="color: #475569;">Razorpay will attempt to retry the charge automatically. To avoid interruption to your health analysis and CGM reports, please verify your card details or balance in the app.</p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName} Billing" <support@mitoreboot.in>`,
        to: email,
        subject: `Urgent: AutoPay Payment Failed for ${appName}`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Error sending payment failed email:', err);
    }
  }

  /**
   * Send High Glucose Spike Alert
   */
  public static async sendHighSpikeAlert(email: string, name: string, reading: number, threshold: number, time: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('⚠️ High Glucose Alert', `
      <p>Hi ${name},</p>
      <p>We detected a significant glucose spike in your recent data.</p>
      <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #ef4444; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #991b1b; font-weight: 600;">Spike Details:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #b91c1c; padding-left: 20px;">
          <li><strong>Recorded Level:</strong> ${reading} mg/dL</li>
          <li><strong>Your Safe Threshold:</strong> ${threshold} mg/dL</li>
          <li><strong>Time:</strong> ${new Date(time).toLocaleString()}</li>
        </ul>
      </div>
      <p>Please log into the app to view your analysis and review your recent meals.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Alerts" <support@mitoreboot.in>`, to: email, subject: `Urgent: High Glucose Spike Detected (${appName})`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Account Blocked Notification Email
   */
  public static async sendBlockNotificationEmail(email: string, name: string, reason: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Account Suspended', `
      <p>Hi ${name},</p>
      <p>We are writing to inform you that your ${appName} account has been suspended.</p>
      <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #ef4444; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #991b1b; font-weight: 600;">Reason for Suspension:</p>
        <p style="margin: 8px 0 0 0; color: #b91c1c;">${reason}</p>
      </div>
      <p>If you believe this is a mistake or have questions, please contact our support team at support@mitoreboot.in.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Security" <support@mitoreboot.in>`, to: email, subject: `${appName} Account Suspended`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Account Unblocked / Reactivated Notification Email
   */
  public static async sendUnblockNotificationEmail(email: string, name: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Account Reactivated', `
      <p>Hi ${name},</p>
      <p>Great news! Your <strong>${appName}</strong> account has been reviewed and successfully reactivated by our administration team.</p>
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #16a34a; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #15803d; font-weight: 600;">Account Status: Active</p>
        <p style="margin: 8px 0 0 0; color: #166534;">You now have full access to your health metrics, habit tracking, meal logs, and premium features.</p>
      </div>
      <p>You can now open the ${appName} app and log in using your registered mobile number or email.</p>
      <p>If you have any questions or require assistance, our support team is always here to help at support@mitoreboot.in.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Support" <support@mitoreboot.in>`, to: email, subject: `${appName} Account Reactivated - Welcome Back`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Password Reset Link Email
   */
  public static async sendPasswordResetEmail(email: string, name: string, resetLink: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Password Reset Request', `
      <p>Hi ${name},</p>
      <p>We received a request to reset your password for your ${appName} account. You can reset your password by clicking the link below:</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">Reset Password</a>
      </div>
      <p>This reset link will expire in 30 minutes. If you did not make this request, you can safely ignore this email.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Security" <support@mitoreboot.in>`, to: email, subject: `${appName} Password Reset Link`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send an answer to a support ticket
   */
  public static async sendSupportAnswerEmail(email: string, name: string, question: string, answer: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Re: Your Support Question', `
      <p>Hi ${name},</p>
      <p>Thank you for reaching out to ${appName} Support.</p>
      <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0 0 8px 0; color: #64748b; font-size: 13px; text-transform: uppercase; font-weight: bold;">Your Question:</p>
        <p style="margin: 0; font-style: italic;">"${question}"</p>
      </div>
      <p style="font-weight: 600;">Our Answer:</p>
      <p>${answer}</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Support" <support@mitoreboot.in>`, to: email, subject: `Re: Your ${appName} Support Question`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Expiry Warning Email
   */
  public static async sendExpiryWarningEmail(email: string, name: string, daysLeft: number) {
    const { appName, appTagline } = await EmailService.getBranding();

    const subject = daysLeft === 1
      ? `Urgent Action Required: Your ${appName} Subscription Expires Tomorrow!`
      : `Action Required: Your ${appName} Subscription is Expiring in ${daysLeft} Days`;

    const html = generateEmailTemplate('Action Required: Subscription Expiring', `
      <p>Hi ${name},</p>
      <p>Your ${appName} subscription is expiring in <strong>${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}</strong>.</p>
      <p>Please ensure your payment method is up to date, or renew your subscription to avoid losing access to your premium features (like your Food Scanner, glucose spiking charts, and PDF reports).</p>
      <p>To renew your plan, please log into the app and update your subscription details in your Profile.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Billing" <support@mitoreboot.in>`, to: email, subject, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Subscription Expired Email
   */
  public static async sendSubscriptionExpiredEmail(email: string, name: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Your Subscription Has Expired', `
      <p>Hi ${name},</p>
      <p>Your ${appName} subscription has officially expired and premium features have been deactivated.</p>
      <p>Your logged meals and glucose logs remain saved. However, to re-enable continuous syncing, food scanning, and advanced analytics, you will need to choose a plan and reactivate your subscription.</p>
      <p>You can update your billing status anytime by logging into the app and visiting your Profile configurations.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Billing" <support@mitoreboot.in>`, to: email, subject: `Your ${appName} Subscription Has Expired`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Exclusive Subscription Coupon Email to Individual User
   */
  public static async sendIndividualCouponEmail(params: {
    email: string;
    name: string;
    couponCode: string;
    discountText: string;
    expiryDate?: Date;
    customMessage?: string;
  }) {
    const { email, name, couponCode, discountText, expiryDate, customMessage } = params;
    const { appName, appTagline } = await EmailService.getBranding();

    const expiryString = expiryDate 
      ? new Date(expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : 'No Expiration Date';

    const subject = `${appName} Account Membership Voucher: ${couponCode}`;

    const html = generateEmailTemplate(`${appName} Membership Voucher`, `
      <p style="font-size: 15px; color: #1e293b;">Hello <strong>${name || 'Valued Member'}</strong>,</p>
      <p style="color: #334155; font-size: 14px; line-height: 1.6;">
        Your subscription access code is <strong>${couponCode}</strong>. Redeem it in your ${appName} App Profile under Subscriptions.
      </p>

      ${customMessage ? `
        <div style="background-color: #f8fafc; border-left: 4px solid #2563eb; padding: 12px 16px; border-radius: 6px; margin: 16px 0;">
          <p style="margin: 0; color: #1e293b; font-size: 13px; font-style: italic;">"${customMessage}"</p>
        </div>
      ` : ''}

      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
        <span style="font-size: 11px; font-weight: 700; color: #15803d; text-transform: uppercase; letter-spacing: 1px;">Access Voucher Code</span>
        <div style="font-size: 26px; font-weight: 800; color: #0f172a; letter-spacing: 2px; margin: 10px 0; background: #ffffff; padding: 10px 18px; border-radius: 8px; display: inline-block; border: 1px solid #cbd5e1;">
          ${couponCode}
        </div>
        <p style="margin: 6px 0 0; font-size: 14px; font-weight: 700; color: #16a34a;">
          Offer: ${discountText}
        </p>
        <p style="margin: 4px 0 0; font-size: 12px; color: #64748b;">
          Valid until: ${expiryString}
        </p>
      </div>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700; color: #1e293b;">
          Redeem it in your ${appName} App Profile under Subscriptions:
        </p>
        <ol style="margin: 0; padding-left: 18px; color: #475569; font-size: 13px; line-height: 1.6;">
          <li>Open the <strong>${appName}</strong> app on your phone.</li>
          <li>Go to <strong>Profile &rarr; Subscription & Plans</strong>.</li>
          <li>Enter promo code <strong>${couponCode}</strong> and tap <strong>Apply</strong>.</li>
        </ol>
      </div>

      <p style="color: #64748b; font-size: 12px; margin-top: 20px;">
        If you have any questions or require assistance, simply reply directly to this email.
      </p>
    `, appName, appTagline);

    const plainText = [
      `Hello ${name || 'Valued Member'},`,
      '',
      `Your subscription access code is ${couponCode}. Redeem it in your ${appName} App Profile under Subscriptions.`,
      `Offer: ${discountText}`,
      `Valid until: ${expiryString}`,
      customMessage ? `Note: "${customMessage}"` : '',
      '',
      `How to Redeem:`,
      `1. Open the ${appName} app on your phone.`,
      '2. Go to Profile -> Subscription & Plans.',
      `3. Enter your code ${couponCode} and tap Apply.`,
      '',
      `If you need any assistance, reply directly to this email.`,
      '',
      `Best regards,`,
      `The ${appName} Team`
    ].filter(Boolean).join('\n');

    try {
      await transporter.sendMail({
        from: `"${appName}" <support@mitoreboot.in>`,
        replyTo: 'support@mitoreboot.in',
        to: email,
        subject,
        text: plainText,
        html,
        headers: {
          'X-Entity-Ref-ID': couponCode
        }
      });
      console.log(`[EmailService] Individual coupon email sent successfully to ${maskEmail(email)}`);
    } catch (err: any) {
      console.error('[EmailService] Error sending individual coupon email:', err?.message || err);
      throw err;
    }
  }

  /**
   * Send Manual Admin Email to User
   */
  public static async sendManualAdminEmail(email: string, title: string, body: string): Promise<boolean> {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate(title, `
      <p>${body.replace(/\n/g, '<br/>')}</p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({ from: `"${appName} Admin" <support@mitoreboot.in>`, to: email, subject: title, html });
      return true;
    } catch (err) {
      console.error(`[EmailService] Manual admin email to ${maskEmail(email)} failed:`, err);
      return false;
    }
  }

  /**
   * Send Refund Processed Email
   */
  public static async sendRefundEmail(email: string, name: string, refundAmount: number) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Refund Processed Successfully', `
      <p>Hi ${name},</p>
      <p>We are writing to inform you that a refund has been processed for your subscription transaction.</p>
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #22c55e; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #166534; font-weight: 600;">Refund Details:</p>
        <p style="margin: 4px 0 0 0; color: #15803d;">Amount Credited: ₹${refundAmount.toFixed(2)}</p>
      </div>
      <p>The refunded amount will reflect in your original payment source within 5-7 business days.</p>
      <p>If you have any questions, please contact our support team.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Billing" <support@mitoreboot.in>`, to: email, subject: `${appName} Refund Processed`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Subscription Override Alert Email
   */
  public static async sendSubscriptionOverrideEmail(email: string, name: string, actionName: 'cancelled' | 'extended' | 'changed', details: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const title = actionName === 'cancelled' ? 'Subscription Cancelled' : actionName === 'extended' ? 'Subscription Extended' : 'Subscription Tier Adjusted';
    const html = generateEmailTemplate(title, `
      <p>Hi ${name},</p>
      <p>An administrator has manually updated your ${appName} subscription status.</p>
      <div style="background-color: #f1f5f9; padding: 20px; border-radius: 12px; margin: 24px 0;">
        <p style="margin: 0; font-size: 14px; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700;">Override Details</p>
        <p style="margin: 4px 0 0 0; color: #1e293b;">${details}</p>
      </div>
      <p>You can check your current subscription validity anytime under "Profile" > "Billing" in the app.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Billing" <support@mitoreboot.in>`, to: email, subject: `${appName} Alert: ${title}`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Login Notification Email
   */
  public static async sendLoginNotificationEmail(email: string, name: string, details: { time: string; location: string; device: string }) {
    console.log(`[EmailService] Attempting to send login notification email to: ${email}`);
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('New Login Detected', `
      <p>Hi ${name},</p>
      <p>We detected a new login to your ${appName} account.</p>
      <div style="background-color: #f1f5f9; padding: 20px; border-radius: 12px; margin: 24px 0; font-size: 14px;">
        <p style="margin: 0; color: #475569; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;">Login Details</p>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600; width: 120px;">Time:</td>
            <td style="padding: 6px 0; color: #1e293b; font-weight: 700;">${details.time}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Location:</td>
            <td style="padding: 6px 0; color: #1e293b; font-weight: 700;">${details.location}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Device/Browser:</td>
            <td style="padding: 6px 0; color: #1e293b; font-weight: 700;">${details.device}</td>
          </tr>
        </table>
      </div>
      <p style="color: #64748b; font-size: 13px;">If this was you, you can safely ignore this email. If you do not recognize this activity, please reset your password immediately or contact support.</p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName} Security" <support@mitoreboot.in>`,
        to: email,
        subject: `Security Alert: New Login to ${appName}`,
        html
      });
      console.log(`[EmailService] Login notification email sent successfully to: ${maskEmail(email)}`);
    } catch (err) {
      console.error('[EmailService] Failed to send login notification email:', err);
    }
  }

  /**
   * Send Profile Edit Approved Email
   */
  public static async sendProfileEditApprovedEmail(email: string, name: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Profile Update Approved', `
      <p>Hi ${name},</p>
      <p>Great news! Your recent request to update your profile information has been reviewed and <strong>approved</strong> by our administrative team.</p>
      <p>The changes have now been applied to your account. You can log into the app to see your updated profile.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Support" <support@mitoreboot.in>`, to: email, subject: `${appName} Profile Update Approved`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Profile Edit Rejected Email
   */
  public static async sendProfileEditRejectedEmail(email: string, name: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Profile Update Notice', `
      <p>Hi ${name},</p>
      <p>We are writing regarding your recent request to update your profile information on ${appName}.</p>
      <p>After reviewing the requested changes, our administrative team was unable to approve them at this time. Your profile remains unchanged.</p>
      <p>If you believe this was a mistake or have any questions, please contact our support team.</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName} Support" <support@mitoreboot.in>`, to: email, subject: `${appName} Profile Update Notice`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Appointment Notifications
   */
  public static async sendAppointmentEmail(type: 'booked' | 'confirmed' | 'completed' | 'prescription' | 'cancelled', appointmentId: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const { Appointment } = require('../models/Appointment');
    
    const appt = await Appointment.findById(appointmentId)
      .populate('doctorId')
      .populate('userId');

    if (!appt || !appt.userId?.email) return;

    let subject = '';
    let body = '';

    if (type === 'booked') {
      subject = `Appointment Booked - Pending Confirmation`;
      body = `<p>Hi ${appt.userId.name},</p>
              <p>Your appointment request with <strong>Dr. ${appt.doctorId.name}</strong> for ${appt.date} at ${appt.time} has been received and is pending confirmation.</p>
              <p>Reason: ${appt.reason}</p>`;
    } else if (type === 'confirmed') {
      const isOnline = appt.type === 'online';
      subject = isOnline ? `Appointment Confirmed - Google Meet Link` : `Appointment Confirmed - Clinic Visit Details`;
      body = `<p>Hi ${appt.userId.name},</p>
              <p>Your appointment with <strong>Dr. ${appt.doctorId.name}</strong> is confirmed!</p>
              <p><strong>Date:</strong> ${appt.date}</p>
              <p><strong>Time:</strong> ${appt.time}</p>
              ${isOnline 
                ? `<p><strong>Join Meeting:</strong> <a href="${appt.meetingLink}">${appt.meetingLink}</a></p>` 
                : `<p><strong>Clinic Instructions & Location:</strong> ${appt.meetingLink || 'Please visit the clinic at the scheduled slot.'}</p>`
              }`;
    } else if (type === 'completed') {
      subject = `Appointment Completed & Invoice Generated`;
      const backendUrl = process.env.BACKEND_URL || 'http://localhost:5001';
      const invoiceDownload = appt.invoiceUrl ? `<p><strong>Invoice PDF:</strong> <a href="${signUploadUrl(`${backendUrl}${appt.invoiceUrl}`)}">Download Invoice</a></p>` : '';
      const rxDownload = appt.prescriptionUrl ? `<p><strong>Prescription:</strong> <a href="${signUploadUrl(appt.prescriptionUrl)}">Download Prescription</a></p>` : '';
      body = `<p>Hi ${appt.userId.name},</p>
              <p>Your consultation with <strong>Dr. ${appt.doctorId.name}</strong> on ${appt.date} has been completed.</p>
              <p><strong>Consultation Notes:</strong> ${appt.notes || 'None provided.'}</p>
              ${appt.prescriptionText ? `<p><strong>Prescription Notes:</strong> ${appt.prescriptionText}</p>` : ''}
              ${rxDownload}
              ${invoiceDownload}`;
    } else if (type === 'prescription') {
      subject = `Prescription Shared`;
      body = `<p>Hi ${appt.userId.name},</p>
              <p>Dr. ${appt.doctorId.name} has shared a prescription for your consultation.</p>
              <p><strong>Download/View:</strong> <a href="${signUploadUrl(appt.prescriptionUrl)}">Open prescription</a></p>`;
    } else if (type === 'cancelled') {
      subject = `Appointment Request Declined`;
      body = `<p>Hi ${appt.userId.name},</p>
              <p>Unfortunately, your appointment request with <strong>Dr. ${appt.doctorId.name}</strong> for <strong>${appt.date} at ${appt.time}</strong> was <strong>not accepted</strong> by the doctor.</p>
              <p>Please book a different time slot that works better, or contact support if you need assistance.</p>`;
    }

    const html = generateEmailTemplate(subject, body, appName, appTagline);
    
    // Send to Patient
    try {
      const patientAttachments: any[] = [];
      if (type === 'completed' && appt.invoiceUrl) {
        const fullPath = path.join(__dirname, '../../', appt.invoiceUrl);
        if (fs.existsSync(fullPath)) {
          patientAttachments.push({
            filename: `Invoice-${appt._id}.pdf`,
            path: fullPath
          });
        }
      }

      await transporter.sendMail({
        from: `"${appName} Appointments" <support@mitoreboot.in>`,
        to: appt.userId.email,
        subject: `[${appName}] ${subject}`,
        html,
        attachments: patientAttachments
      });
    } catch (err) {
      console.error(err);
    }

    // Send to Doctor (if booked)
    if (type === 'booked' && appt.doctorId?.email) {
      const docHtml = generateEmailTemplate('New Appointment Booking Request', `
        <p>Hi Dr. ${appt.doctorId.name},</p>
        <p>You have received a new consultation appointment booking from patient <strong>${appt.userId?.name || 'Patient'}</strong>.</p>
        <p><strong>Date:</strong> ${appt.date}</p>
        <p><strong>Time:</strong> ${appt.time}</p>
        <p><strong>Type:</strong> ${appt.type === 'online' ? 'Online Video Consultation' : 'In-Person / Clinic Visit'}</p>
        <p><strong>Consultation Fee:</strong> ₹${appt.consultationFee || 0} (${appt.paymentStatus === 'waived' ? 'Waived / Free' : (appt.paymentStatus === 'paid' ? 'Paid' : 'Pending')})</p>
        <p><strong>Reason:</strong> ${appt.reason || 'General Consultation'}</p>
        ${appt.patientNotes ? `<p><strong>Patient Notes:</strong> ${appt.patientNotes}</p>` : ''}
        ${appt.userId?.mobileNumber ? `<p><strong>Patient Mobile:</strong> ${appt.userId.mobileNumber}</p>` : ''}
        <p>Please log in to your Doctor Portal to review, confirm, or manage this appointment.</p>
      `, appName, appTagline);

      try {
        await transporter.sendMail({
          from: `"${appName} Appointments" <support@mitoreboot.in>`,
          to: appt.doctorId.email,
          subject: `[${appName}] New Appointment Booking: ${appt.userId?.name || 'Patient'} (${appt.date} at ${appt.time})`,
          html: docHtml
        });
      } catch (err) {
        console.error('[EmailService] Error sending appointment email to doctor:', err);
      }
    }

    // Send to Admin (if booked)
    if (type === 'booked') {
      const adminEmail = process.env.ADMIN_EMAIL || 'support@mitoreboot.in';
      const adminHtml = generateEmailTemplate('New Appointment Booked (Admin Alert)', `
        <p>Hello Admin,</p>
        <p>A new appointment has been booked on the platform:</p>
        <p><strong>Patient:</strong> ${appt.userId?.name || 'Patient'} (${appt.userId?.email || 'N/A'}${appt.userId?.mobileNumber ? ` | ${appt.userId.mobileNumber}` : ''})</p>
        <p><strong>Doctor:</strong> Dr. ${appt.doctorId?.name || 'Doctor'} (${appt.doctorId?.email || 'N/A'})</p>
        <p><strong>Date:</strong> ${appt.date}</p>
        <p><strong>Time:</strong> ${appt.time}</p>
        <p><strong>Type:</strong> ${appt.type === 'online' ? 'Online' : 'Offline'}</p>
        <p><strong>Consultation Fee:</strong> ₹${appt.consultationFee || 0} (${appt.paymentStatus})</p>
        <p><strong>Reason:</strong> ${appt.reason || 'General'}</p>
        ${appt.patientNotes ? `<p><strong>Patient Notes:</strong> ${appt.patientNotes}</p>` : ''}
      `, appName, appTagline);

      try {
        await transporter.sendMail({
          from: `"${appName} Appointments" <support@mitoreboot.in>`,
          to: adminEmail,
          subject: `[${appName} Admin] New Appointment Booked: ${appt.userId?.name || 'Patient'} with Dr. ${appt.doctorId?.name || 'Doctor'}`,
          html: adminHtml
        });
      } catch (err) {
        console.error('[EmailService] Error sending appointment alert to admin:', err);
      }
    }

    // Send to Doctor (if confirmed)
    if (type === 'confirmed' && appt.doctorId?.email) {
      const docHtml = generateEmailTemplate('Confirmed Appointment with Patient', `
        <p>Hi Dr. ${appt.doctorId.name},</p>
        <p>You have a confirmed appointment with patient <strong>${appt.userId.name}</strong>.</p>
        <p><strong>Date:</strong> ${appt.date}</p>
        <p><strong>Time:</strong> ${appt.time}</p>
        <p><strong>Meeting Link:</strong> <a href="${appt.meetingLink}">${appt.meetingLink}</a></p>
      `, appName, appTagline);

      try {
        await transporter.sendMail({
          from: `"${appName} Appointments" <support@mitoreboot.in>`,
          to: appt.doctorId.email,
          subject: `[${appName}] Confirmed Appointment: ${appt.userId.name}`,
          html: docHtml
        });
      } catch (err) {
        console.error(err);
      }
    }

    // Send to Doctor (if completed)
    if (type === 'completed' && appt.doctorId?.email) {
      const docHtml = generateEmailTemplate('Consultation Completed Successfully', `
        <p>Hi Dr. ${appt.doctorId.name},</p>
        <p>Your consultation with patient <strong>${appt.userId.name}</strong> on ${appt.date} has been completed.</p>
        <p><strong>Consultation Notes:</strong> ${appt.notes || 'None provided.'}</p>
        ${appt.prescriptionText ? `<p><strong>Prescription Notes:</strong> ${appt.prescriptionText}</p>` : ''}
      `, appName, appTagline);

      const docAttachments: any[] = [];
      if (appt.invoiceUrl) {
        const fullPath = path.join(__dirname, '../../', appt.invoiceUrl);
        if (fs.existsSync(fullPath)) {
          docAttachments.push({
            filename: `Invoice-${appt._id}.pdf`,
            path: fullPath
          });
        }
      }

      try {
        await transporter.sendMail({
          from: `"${appName} Appointments" <support@mitoreboot.in>`,
          to: appt.doctorId.email,
          subject: `[${appName}] Consultation Completed: ${appt.userId.name}`,
          html: docHtml,
          attachments: docAttachments
        });
      } catch (err) {
        console.error(err);
      }
    }
  }

  public static async sendOrderEmail(type: 'placed' | 'assigned' | 'accepted' | 'shipped' | 'delivered' | 'cancelled', orderId: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const ShopOrder = require('../models/ShopOrder').default;
    const ShopProduct = require('../models/ShopProduct').default;
    const Vendor = require('../models/Vendor').default;

    const order = await ShopOrder.findById(orderId)
      .populate('userId')
      .populate('vendorId');

    if (!order) return;

    // Dynamically resolve Vendor (from order.vendorId, or order's products, or active vendor in database)
    let vendor = order.vendorId;
    if (!vendor && order.products && order.products.length > 0) {
      try {
        const firstProd = await ShopProduct.findById(order.products[0].productId);
        if (firstProd?.vendorId) {
          vendor = await Vendor.findById(firstProd.vendorId);
        }
      } catch (err) {
        console.error('[EmailService] Error resolving vendor from product:', err);
      }
    }
    if (!vendor) {
      try {
        vendor = await Vendor.findOne({ isActive: true });
      } catch (err) {
        console.error('[EmailService] Error resolving default active vendor:', err);
      }
    }

    const vendorName = vendor?.name || 'Arivu Foods';
    const displayOrderId = order.vendorOrderId || order._id.toString();
    const customerName = order.patientName || order.userId?.name || 'Valued Patient';
    const currencySymbol = order.currency === 'USD' ? '$' : '₹';
    const totalFormatted = `${currencySymbol}${Number(order.totalAmount || 0).toFixed(2)}`;
    const orderViewUrl = `https://api.mitoreboot.in/orders/${order._id}`;

    // Resolve Vendor Logo & App Logo URLs directly via HTTPS CDN (prevents email clients from treating logos as attachment files)
    let vendorLogoUrl: string | undefined;
    const appLogoUrl = 'https://app.mitoreboot.in/assets/mitoreboot-logo.png';
    const vendorEmailAttachments: any[] = [];

    // 1. Vendor Logo resolution - Always guarantee authentic Arivu Foods brand logo via CDN URL
    const isArivu = (vendorName && vendorName.toLowerCase().includes('arivu')) || vendor?.slug === 'arivu-foods';
    const arivuOfficialCdnLogo = 'https://app.mitoreboot.in/assets/arivu-logo.png';

    if (isArivu) {
      vendorLogoUrl = arivuOfficialCdnLogo;
    } else {
      const vendorLogoField = vendor?.logo;
      if (vendorLogoField) {
        if (vendorLogoField.startsWith('http://') || vendorLogoField.startsWith('https://')) {
          vendorLogoUrl = vendorLogoField;
        } else {
          const cleanPath = vendorLogoField.replace(/^\//, '');
          vendorLogoUrl = `https://api.mitoreboot.in/${cleanPath}`;
        }
      }
    }

    const shippingAddressText = order.shippingAddress 
      ? [order.shippingAddress.line1, order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postalCode].filter(Boolean).join(', ')
      : 'Address on file';

    const subtotalNum = (order.products || []).reduce((acc: number, p: any) => acc + ((p.price || 0) * (p.qty || p.quantity || 1)), 0);
    const shippingNum = Number(order.shippingCharge || 0);
    const discountNum = Number(order.discountAmount || 0);

    const itemsList = (order.products || []).map((p: any) => ({
      name: p.variantName ? `${p.name} (${p.variantName})` : (p.name || 'Product'),
      qty: p.qty || p.quantity || 1,
      price: p.price ?? p.unitPrice ?? 0
    }));

    let subject = '';
    let attachments: any[] = [];

    const orderUser: any = order.userId;
    const emailEnabled = orderUser?.notificationPreferences?.email?.orderUpdates !== false;

    if (type === 'placed') {
      // 1. Send Co-Branded Placed confirmation to Patient (if email enabled)
      if (emailEnabled && (order.userId?.email || order.patientEmail)) {
        const recipientEmail = order.userId?.email || order.patientEmail;
        subject = `Order Placed Successfully (#${displayOrderId})`;
        const userHtml = generateShopCoBrandedEmailTemplate({
          vendorName,
          vendorLogoUrl,
          appLogoUrl,
          categoryTag: 'ORDER CONFIRMATION',
          heading: `Order Confirmed with ${vendorName}`,
          displayOrderId,
          mainMessage: `
            <p>Hi <strong>${customerName}</strong>,</p>
            <p>Thank you for choosing MitoReboot! Your order of total amount <strong>${totalFormatted}</strong> has been received and confirmed.</p>
            <p>We have assigned your order directly to our trusted fulfillment partner <strong>${vendorName}</strong>. Their team is carefully preparing your order for safe and fresh delivery.</p>
          `,
          statusBadgeText: `Order Placed Successfully (${vendorName})`,
          statusBadgeColor: 'emerald',
          statusRightText: 'Confirmed',
          summaryRows: [
            { label: 'Order ID', value: `#${displayOrderId}` },
            { label: 'Fulfillment Partner', value: `🌱 ${vendorName}` },
            { label: 'Cart Subtotal', value: `${currencySymbol}${subtotalNum.toFixed(2)}` },
            ...(discountNum > 0 ? [{ label: 'Coupon Discount', value: `-${currencySymbol}${discountNum.toFixed(2)}` }] : []),
            { label: 'Standard Shipping', value: shippingNum === 0 ? 'FREE (Pan-India Express)' : `${currencySymbol}${shippingNum.toFixed(2)}` },
            { label: 'Total Amount', value: totalFormatted },
            { label: 'Delivery Address', value: shippingAddressText }
          ],
          itemsList,
          buttonText: 'View Order in App',
          buttonUrl: orderViewUrl,
          additionalNote: `Your items are sourced directly from verified organic and wellness producers under the ${vendorName} quality pledge.`
        });

        try {
          await transporter.sendMail({
            from: `"${appName} Shop" <support@mitoreboot.in>`,
            to: order.userId.email,
            subject: `[${appName}] ${subject}`,
            html: userHtml,
            attachments: vendorEmailAttachments
          });
        } catch (err) {
          console.error('Error sending order placed mail to user:', err);
        }
      }

      // 2. Send New Order notification to Admin
      try {
        const adminSubject = `New Order Placed - ID: ${displayOrderId}`;
        const adminBody = `<p>A new order has been placed on the platform.</p>
                           <p><strong>Order ID:</strong> ${displayOrderId}</p>
                           <p><strong>Internal Database Ref:</strong> ${order._id}</p>
                           <p><strong>Assigned Vendor:</strong> ${vendorName}</p>
                           <p><strong>Patient Name:</strong> ${customerName}</p>
                           <p><strong>Total Amount:</strong> ${totalFormatted}</p>
                           <p>Fulfillment partner has been assigned and notified.</p>`;
        const adminHtml = generateEmailTemplate(adminSubject, adminBody, appName, appTagline);
        
        await transporter.sendMail({
          from: `"${appName} Shop" <support@mitoreboot.in>`,
          to: process.env.ADMIN_EMAIL || 'support@mitoreboot.in',
          subject: `[Admin] ${adminSubject}`,
          html: adminHtml
        });
      } catch (err) {
        console.error('Error sending admin notification:', err);
      }

      return;
    }

    if (type === 'assigned') {
      // Send mail to Patient
      if (emailEnabled && order.userId?.email) {
        subject = `Your Order #${displayOrderId} has been Assigned`;
        const userHtml = generateShopCoBrandedEmailTemplate({
          vendorName,
          vendorLogoUrl,
          appLogoUrl,
          categoryTag: 'FULFILLMENT UPDATE',
          heading: `Your Order is Being Prepared with ${vendorName}`,
          displayOrderId,
          mainMessage: `
            <p>Hi <strong>${customerName}</strong>,</p>
            <p>Good news! Your order is now being packed and prepared by our partner <strong>${vendorName}</strong>.</p>
            <p>The team is ensuring your items meet the highest standards of quality, freshness, and packaging, and will issue tracking details shortly.</p>
          `,
          statusBadgeText: `Preparing at ${vendorName}`,
          statusBadgeColor: 'indigo',
          statusRightText: 'In Progress',
          summaryRows: [
            { label: 'Order ID', value: `#${displayOrderId}` },
            { label: 'Fulfillment Partner', value: `🌱 ${vendorName}` },
            { label: 'Delivery Address', value: shippingAddressText }
          ],
          itemsList,
          buttonText: 'View Order in App',
          buttonUrl: orderViewUrl
        });

        try {
          await transporter.sendMail({
            from: `"${appName} Shop" <support@mitoreboot.in>`,
            to: order.userId.email,
            subject: `[${appName}] ${subject}`,
            html: userHtml,
            attachments: vendorEmailAttachments
          });
        } catch (e) {
          console.error(e);
        }
      }

      // Send mail to Vendor
      if (order.vendorId?.email) {
        const vendorSubject = `New Order Assigned - ID: ${displayOrderId}`;
        const vendorBody = `<p>Hello ${order.vendorId.name},</p>
                            <p>You have been assigned a new fulfillment order (ID: <strong>${displayOrderId}</strong>).</p>
                            <p>Please log in to your Vendor Portal to accept and process the shipment.</p>`;
        const vendorHtml = generateEmailTemplate(vendorSubject, vendorBody, appName, appTagline);
        try {
          await transporter.sendMail({
            from: `"${appName} Shop Logistics" <support@mitoreboot.in>`,
            to: order.vendorId.email,
            subject: `[Vendor Portal] ${vendorSubject}`,
            html: vendorHtml
          });
        } catch (e) {
          console.error(e);
        }
      }

      return;
    }

    if (type === 'accepted') {
      // Vendor Accepted order - Notify Admin
      try {
        const adminSubject = `Vendor Accepted Order - ID: ${displayOrderId}`;
        const adminBody = `<p>Vendor <strong>${vendorName}</strong> has accepted the order <strong>${displayOrderId}</strong> and started processing it.</p>`;
        const adminHtml = generateEmailTemplate(adminSubject, adminBody, appName, appTagline);
        await transporter.sendMail({
          from: `"${appName} Shop" <support@mitoreboot.in>`,
          to: process.env.ADMIN_EMAIL || 'support@mitoreboot.in',
          subject: `[Admin] ${adminSubject}`,
          html: adminHtml
        });
      } catch (e) {
        console.error(e);
      }
      return;
    }

    if (type === 'shipped') {
      if (emailEnabled && order.userId?.email) {
        subject = `Your Order #${displayOrderId} has been Shipped!`;
        const courier = order.trackingDetails?.courierName || `${vendorName} Logistics`;
        const trackingId = order.trackingDetails?.trackingId || 'In Transit';
        const trackingUrl = order.trackingDetails?.trackingUrl;

        const userHtml = generateShopCoBrandedEmailTemplate({
          vendorName,
          vendorLogoUrl,
          appLogoUrl,
          categoryTag: 'SHIPMENT UPDATE',
          heading: `Your Order is on the Way!`,
          displayOrderId,
          mainMessage: `
            <p>Hi <strong>${customerName}</strong>,</p>
            <p>Great news! Your package has been dispatched by <strong>${vendorName}</strong> and is currently on its way to your delivery address.</p>
          `,
          statusBadgeText: 'Shipped & Out for Delivery',
          statusBadgeColor: 'emerald',
          statusRightText: 'On the Way',
          summaryRows: [
            { label: 'Order ID', value: displayOrderId },
            { label: 'Tracking Number', value: trackingId },
            { label: 'Logistics Provider', value: courier },
            { label: 'Destination', value: shippingAddressText }
          ],
          itemsList,
          buttonText: 'View Order in App',
          buttonUrl: orderViewUrl,
          additionalNote: trackingUrl 
            ? `You can also track with the carrier directly: <a href="${trackingUrl}" style="color: #15803d; font-weight: bold; text-decoration: underline;" target="_blank">Track on ${courier}</a>`
            : undefined
        });

        try {
          await transporter.sendMail({
            from: `"${appName} Shop" <support@mitoreboot.in>`,
            to: order.userId.email,
            subject: `[${appName}] ${subject}`,
            html: userHtml,
            attachments: vendorEmailAttachments
          });
        } catch (e) {
          console.error(e);
        }
      }
      return;
    }

    if (type === 'delivered') {
      // Attach Invoice PDF if present
      if (order.invoiceUrl) {
        const fullPath = path.join(__dirname, '../../', order.invoiceUrl);
        if (fs.existsSync(fullPath)) {
          attachments.push({
            filename: `Invoice-${displayOrderId}.pdf`,
            path: fullPath
          });
        }
      }

      // Send to Patient
      if (emailEnabled && order.userId?.email) {
        subject = `Your Order #${displayOrderId} has been Delivered 🎉`;
        
        const userHtml = generateShopCoBrandedEmailTemplate({
          vendorName,
          vendorLogoUrl,
          appLogoUrl,
          categoryTag: 'DELIVERY CONFIRMATION',
          heading: 'Your Order Has Arrived!',
          displayOrderId,
          mainMessage: `
            <p>Hi <strong>${customerName}</strong>,</p>
            <p>Your order fulfilled by <strong>${vendorName}</strong> has been successfully delivered. We hope you are satisfied with the items!</p>
            ${order.invoiceUrl ? `<p>Your official tax invoice is attached to this email for your records.</p>` : ''}
            <p>We would love to hear your feedback on the items and delivery experience.</p>
          `,
          statusBadgeText: 'Delivered Successfully',
          statusBadgeColor: 'emerald',
          statusRightText: 'Delivered',
          summaryRows: [
            { label: 'Order ID', value: `#${displayOrderId}` },
            { label: 'Fulfilled By', value: `🌱 ${vendorName}` },
            { label: 'Delivered To', value: shippingAddressText },
            { label: 'Total Paid', value: totalFormatted }
          ],
          itemsList,
          buttonText: 'View Order in App',
          buttonUrl: orderViewUrl
        });

        try {
          await transporter.sendMail({
            from: `"${appName} Shop" <support@mitoreboot.in>`,
            to: order.userId.email,
            subject: `[${appName}] ${subject}`,
            html: userHtml,
            attachments: [...vendorEmailAttachments, ...attachments]
          });
        } catch (e) {
          console.error(e);
        }
      }

      // Notify Admin
      try {
        const adminSubject = `Order Delivered successfully - ID: ${displayOrderId}`;
        const adminBody = `<p>Order <strong>${displayOrderId}</strong> has been marked as <strong>Delivered</strong> by Vendor <strong>${vendorName}</strong>.</p>
                           <p>Fulfillment completed successfully.</p>`;
        const adminHtml = generateEmailTemplate(adminSubject, adminBody, appName, appTagline);
        await transporter.sendMail({
          from: `"${appName} Shop" <support@mitoreboot.in>`,
          to: process.env.ADMIN_EMAIL || 'support@mitoreboot.in',
          subject: `[Admin] ${adminSubject}`,
          html: adminHtml
        });
      } catch (e) {
        console.error(e);
      }
      return;
    }

    if (type === 'cancelled') {
      if (emailEnabled && (order.userId?.email || order.patientEmail)) {
        const recipientEmail = order.patientEmail || order.userId?.email;
        subject = `Order #${displayOrderId} Cancellation & Refund Update`;
        const userHtml = generateShopCoBrandedEmailTemplate({
          vendorName,
          vendorLogoUrl,
          appLogoUrl,
          categoryTag: 'ORDER CANCELLED',
          heading: 'Order Cancellation Update',
          displayOrderId,
          mainMessage: `
            <p>Hi <strong>${customerName}</strong>,</p>
            <p>Your cancellation / refund request for order <strong>#${displayOrderId}</strong> has been processed.</p>
            <p>${order.cancellationRequest?.adminNotes ? `<strong>Note from our team:</strong> ${order.cancellationRequest.adminNotes}` : ''}</p>
            <p>If you were charged, your refund has been initiated back to your original payment method.</p>
          `,
          statusBadgeText: 'Order Cancelled',
          statusBadgeColor: 'rose',
          statusRightText: 'Cancelled',
          summaryRows: [
            { label: 'Order ID', value: `#${displayOrderId}` },
            { label: 'Total Amount', value: totalFormatted },
            { label: 'Refund Status', value: order.cancellationRequest?.refundStatus || 'Processing' }
          ],
          itemsList,
          buttonText: 'View Order Details',
          buttonUrl: orderViewUrl
        });

        try {
          await transporter.sendMail({
            from: `"${appName} Support" <support@mitoreboot.in>`,
            to: recipientEmail,
            subject: `[${appName}] ${subject}`,
            html: userHtml,
            attachments: vendorEmailAttachments
          });
        } catch (e) {
          console.error('Error sending cancellation email:', e);
        }
      }
      return;
    }
  }

  /**
   * Send Report Ready Email
   */
  public static async sendReportReadyEmail(email: string, name: string, pdfUrl?: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    
    const digitalReportSection = pdfUrl ? `
      <div style="margin-top: 20px;">
        <a href="${signUploadUrl(pdfUrl)}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
          View Digital Report (PDF)
        </a>
      </div>
    ` : '';

    const html = generateEmailTemplate(`Your Lab Report is Ready`, `
      <p>Hi ${name},</p>
      <p>Good news! Your lab test report is now ready.</p>
      ${digitalReportSection}
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #22c55e; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #166534; font-weight: 600;">Next Steps:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #15803d; padding-left: 20px;">
          <li>If you opted for a physical report, you can now collect it from the diagnostic center.</li>
          <li>Check your ${appName} app to track your booking status.</li>
        </ul>
      </div>
      <p>Thank you for choosing ${appName}!</p>
    `, appName, appTagline);
    try { await transporter.sendMail({ from: `"${appName}" <support@mitoreboot.in>`, to: email, subject: `Your Lab Report is Ready`, html }); } catch (err) { console.error(err); }
  }

  /**
   * Send Daily Metabolic Check-in Reminder Email
   */
  public static async sendDailyCheckinEmail(email: string, name: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Daily Metabolic & Habit Check-in', `
      <p>Hi ${name},</p>
      <p>It's time for your daily metabolic check-in! Logging your habits, fasting windows, and activity takes less than 60 seconds and helps protect your cellular defenses.</p>
      <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #1e40af; font-weight: 600;">Today's Focus:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #1d4ed8; padding-left: 20px;">
          <li>Review your glucose & dietary balance</li>
          <li>Log your stillness & breathwork sessions</li>
          <li>Maintain your wellness and longevity streak</li>
        </ul>
      </div>
      <p><a href="https://api.mitoreboot.in/open-app?screen=habits" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Open Daily Check-in</a></p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName}" <support@mitoreboot.in>`,
        to: email,
        subject: `Daily Metabolic Check-in • ${appName}`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Daily check-in email error:', err);
    }
  }

  /**
   * Send Daily Motivation Guidance Email
   */
  public static async sendDailyMotivationEmail(email: string, name: string, dayNumber: number, text: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate(`Daily Health Guidance • Day ${dayNumber}`, `
      <p>Hi ${name},</p>
      <p style="font-size: 15px; color: #1e293b; line-height: 1.6;">Here is your daily cellular health and metabolic guidance for today:</p>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #3b82f6; padding: 18px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #0f172a; font-size: 16px; font-weight: 600; font-style: italic;">"${text}"</p>
        <p style="margin-top: 10px; margin-bottom: 0; color: #64748b; font-size: 12px;">Mito Reboot 365-Day Protocol • Day ${dayNumber}</p>
      </div>
      <p><a href="https://api.mitoreboot.in/open-app?screen=home" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Open Mito Reboot</a></p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName}" <support@mitoreboot.in>`,
        to: email,
        subject: `Day ${dayNumber} Daily Motivation • ${appName}`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Daily motivation email error:', err);
    }
  }

  /**
   * Send Medical / Lab Report Processed Email
   */
  public static async sendReportProcessedEmail(email: string, name: string, reportName: string, readingsCount: number) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Report Processed Successfully', `
      <p>Hi ${name},</p>
      <p>Your uploaded health report <strong>${reportName}</strong> has been successfully analyzed.</p>
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #22c55e; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #166534; font-weight: 600;">Analysis Summary:</p>
        <ul style="margin-top: 8px; margin-bottom: 0; color: #15803d; padding-left: 20px;">
          <li>Report: <strong>${reportName}</strong></li>
          <li>Data Points Parsed: <strong>${readingsCount} readings</strong></li>
          <li>Biomarker Trends & Metrics: <strong>Updated</strong></li>
        </ul>
      </div>
      <p><a href="https://api.mitoreboot.in/open-app?screen=glucose" style="background-color: #059669; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">View Biomarker Insights</a></p>
    `, appName, appTagline);
    try {
      await transporter.sendMail({
        from: `"${appName}" <support@mitoreboot.in>`,
        to: email,
        subject: `Report Processed: ${reportName} • ${appName}`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Report processed email error:', err);
    }
  }

  /**
   * Send Account Deletion Notice with 30-Day Recovery Period
   */
  public static async sendAccountDeletionNoticeEmail(email: string, name: string, scheduledDateStr: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Account Deletion Notice (30-Day Grace Period)', `
      <p>Hi ${name || 'User'},</p>
      <p>We received a request to delete your <strong>${appName}</strong> account.</p>
      <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-left: 4px solid #e11d48; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #9f1239; font-weight: bold; font-size: 15px;">30-Day Recovery Quarantine</p>
        <p style="margin: 8px 0 0 0; color: #be123c; font-size: 13.5px; line-height: 1.5;">
          Your account is now deactivated. In accordance with security and privacy policies, your account is held in a <strong>30-day grace period</strong> until <strong>${scheduledDateStr}</strong> before permanent purging.
        </p>
      </div>

      <h3 style="font-size: 15px; color: #1e293b; margin-top: 20px;">Want to restore or rollback your account?</h3>
      <p style="font-size: 13.5px; color: #475569; line-height: 1.6;">
        If this deletion was done by mistake or you change your mind within the next 30 days, please email our support team at <a href="mailto:support@mitoreboot.in" style="color: #2563eb; font-weight: bold;">support@mitoreboot.in</a> with your registered phone number/email and a brief reason. Our clinical admin team will review and restore your account.
      </p>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 8px; margin: 20px 0; font-size: 12.5px; color: #64748b;">
        <strong>Important:</strong> After 30 days (${scheduledDateStr}), your personal profile, biomarker logs, and medical history will be permanently and irreversibly purged from our systems.
      </div>
    `, appName, appTagline);

    try {
      await transporter.sendMail({
        from: `"${appName} Support" <support@mitoreboot.in>`,
        replyTo: 'support@mitoreboot.in',
        to: email,
        subject: `Your ${appName} Account Deletion Request (30-Day Recovery Period)`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Account deletion notice error:', err);
    }
  }

  /**
   * Send Account Restored Email
   */
  public static async sendAccountRestoredEmail(email: string, name: string) {
    const { appName, appTagline } = await EmailService.getBranding();
    const html = generateEmailTemplate('Account Successfully Restored', `
      <p>Hi ${name || 'User'},</p>
      <p>Great news! Your <strong>${appName}</strong> account has been reviewed and successfully restored by our support team.</p>
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #16a34a; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #15803d; font-weight: bold; font-size: 15px;">Full Access Re-enabled</p>
        <p style="margin: 8px 0 0 0; color: #166534; font-size: 13.5px; line-height: 1.5;">
          All your historical biomarker logs, habits, and subscription status are completely intact. You can now log in using your registered mobile number and OTP.
        </p>
      </div>
      <p><a href="https://api.mitoreboot.in/open-app?screen=home" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Open ${appName} App</a></p>
    `, appName, appTagline);

    try {
      await transporter.sendMail({
        from: `"${appName} Support" <support@mitoreboot.in>`,
        to: email,
        subject: `Your ${appName} Account Has Been Restored`,
        html
      });
    } catch (err) {
      console.error('[EmailService] Account restored email error:', err);
    }
  }

  /**
   * Resend a previously logged email
   */
  public static async resendLoggedEmail(logId: string, overrideRecipient?: string): Promise<{ success: boolean; message: string; messageId?: string }> {
    const log = await SentEmailLog.findById(logId);
    if (!log) {
      throw new Error('Email log not found');
    }
    const to = (overrideRecipient || log.recipient).trim();
    const mailOptions: any = {
      to,
      subject: `[Resend] ${log.subject.replace(/^\[Resend\]\s*/i, '')}`,
      html: log.htmlBody,
      text: log.textBody,
      category: log.category,
      userId: log.userId,
      recipientName: log.recipientName,
      metadata: { originalLogId: log._id, resent: true }
    };
    const info: any = await (transporter as any).sendMail(mailOptions);
    return { success: true, message: `Email successfully resent to ${to}`, messageId: info?.messageId };
  }
}

// ===========================================================================
// Bulk / non-urgent email queue (BullMQ `email` queue, concurrency 5 + rate limit,
// consumed by src/queues/workers.ts). OTP and other transactional emails are NOT
// queued — keep calling EmailService directly for those.
// ===========================================================================
export const QUEUEABLE_EMAIL_METHODS = [
  'sendDailyMotivationEmail',
  'sendDailyCheckinEmail',
  'sendPlanChangeEmail',
  'sendManualAdminEmail',
  'sendExpiryWarningEmail',
  'sendSubscriptionExpiredEmail'
] as const;

export type QueueableEmailMethod = typeof QUEUEABLE_EMAIL_METHODS[number];

/**
 * Enqueue a bulk/non-urgent email. If Redis/BullMQ is unavailable the email is sent
 * directly (awaited), so callers should bound their own concurrency.
 * Returns 'queued' or 'sent' (direct fallback).
 */
export async function queueEmail<M extends QueueableEmailMethod>(
  method: M,
  args: Parameters<(typeof EmailService)[M]>,
  opts: { jobId?: string } = {}
): Promise<'queued' | 'sent'> {
  const queued = await tryAdd(QUEUE_NAMES.email, method, { method, args }, {
    jobId: opts.jobId,
    attempts: 3,
    backoff: { type: 'exponential', delay: 30000 },
    removeOnComplete: { age: 3600, count: 2000 },
    removeOnFail: { age: 7 * 24 * 3600, count: 5000 }
  });
  if (queued) return 'queued';
  await (EmailService[method] as (...a: any[]) => Promise<unknown>)(...(args as any[]));
  return 'sent';
}
