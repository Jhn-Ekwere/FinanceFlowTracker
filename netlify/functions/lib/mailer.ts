import nodemailer from 'nodemailer';

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export async function sendMail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  devOtpPreview?: string;
}): Promise<{ delivered: boolean; mode: 'smtp' | 'dev_console' }> {
  const transporter = createTransporter();
  const from =
    process.env.SMTP_FROM || process.env.SMTP_USER || 'FinanceFlowTracker <no-reply@financeflowtracker.app>';

  if (!transporter) {
    if (process.env.CONTEXT === 'production') {
      throw new Error(
        'Email service is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.'
      );
    }
    console.log('\n================ [DEV EMAIL PREVIEW] ================');
    console.log(`To:      ${params.to}`);
    console.log(`Subject: ${params.subject}`);
    if (params.devOtpPreview) {
      console.log(`OTP:     ${params.devOtpPreview}`);
    }
    console.log(`Body:    ${params.text}`);
    console.log('=====================================================\n');
    return { delivered: true, mode: 'dev_console' };
  }

  await transporter.sendMail({
    from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  return { delivered: true, mode: 'smtp' };
}

export function sendVerificationOtpEmail(email: string, name: string, code: string) {
  return sendMail({
    to: email,
    subject: `${code} is your FinanceFlowTracker verification code`,
    devOtpPreview: code,
    text: `Hi ${name},\n\nYour FinanceFlowTracker email verification code is: ${code}\n\nThis code expires in 10 minutes. If you did not create an account, you can safely ignore this email.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <div style="background: #059669; color: #ffffff; padding: 14px 20px; border-radius: 12px 12px 0 0; font-weight: 700; font-size: 18px;">
          FinanceFlowTracker
        </div>
        <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; padding: 24px; background: #ffffff;">
          <p style="margin: 0 0 12px; font-size: 15px;">Hi ${name},</p>
          <p style="margin: 0 0 20px; font-size: 14px; color: #475569;">
            Use the 6-digit verification code below to verify your email address and activate your private finance vault:
          </p>
          <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; text-align: center; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #059669;">
            ${code}
          </div>
          <p style="margin: 20px 0 0; font-size: 12px; color: #64748b;">
            This code expires in <strong>10 minutes</strong>. Never share this code with anyone.
          </p>
        </div>
      </div>
    `,
  });
}

export function sendPasswordResetOtpEmail(email: string, name: string, code: string) {
  return sendMail({
    to: email,
    subject: `${code} is your FinanceFlowTracker password recovery code`,
    devOtpPreview: code,
    text: `Hi ${name},\n\nWe received a request to reset your FinanceFlowTracker password.\n\nYour 6-digit recovery code is: ${code}\n\nThis code expires in 10 minutes. If you did not request a password reset, you can safely ignore this email.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <div style="background: #0f172a; color: #ffffff; padding: 14px 20px; border-radius: 12px 12px 0 0; font-weight: 700; font-size: 18px;">
          FinanceFlowTracker · Password Recovery
        </div>
        <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; padding: 24px; background: #ffffff;">
          <p style="margin: 0 0 12px; font-size: 15px;">Hi ${name},</p>
          <p style="margin: 0 0 20px; font-size: 14px; color: #475569;">
            Enter the 6-digit recovery code below to set a new password for your FinanceFlowTracker account:
          </p>
          <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; text-align: center; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #059669;">
            ${code}
          </div>
          <p style="margin: 20px 0 0; font-size: 12px; color: #64748b;">
            This code expires in <strong>10 minutes</strong>. If you didn't request this, your password has not been changed.
          </p>
        </div>
      </div>
    `,
  });
}

export function sendPasswordChangedNoticeEmail(email: string, name: string) {
  return sendMail({
    to: email,
    subject: 'Your FinanceFlowTracker password was changed',
    text: `Hi ${name},\n\nYour FinanceFlowTracker account password was just changed. If this wasn't you, please use Forgot Password immediately to secure your account.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <div style="background: #059669; color: #ffffff; padding: 14px 20px; border-radius: 12px 12px 0 0; font-weight: 700; font-size: 18px;">
          FinanceFlowTracker · Security Notice
        </div>
        <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; padding: 24px; background: #ffffff;">
          <p style="margin: 0 0 12px; font-size: 15px;">Hi ${name},</p>
          <p style="margin: 0; font-size: 14px; color: #475569;">
            This is a confirmation that your FinanceFlowTracker password was successfully changed.
            If you did not make this change, please reset your password immediately.
          </p>
        </div>
      </div>
    `,
  });
}

export interface DueExpenseEmailItem {
  name: string;
  amountFormatted: string;
  dueDate: string;
  periodLabel: string;
  status: 'overdue' | 'due_today' | 'due_soon';
}

export function sendDueExpensesReminderEmail(
  email: string,
  name: string,
  budgetName: string,
  items: DueExpenseEmailItem[]
) {
  const count = items.length;
  const rowsHtml = items
    .map((item) => {
      const badgeBg =
        item.status === 'overdue'
          ? '#ffe4e6; color: #be123c'
          : item.status === 'due_today'
          ? '#fef3c7; color: #b45309'
          : '#e0f2fe; color: #0369a1';
      const badgeLabel =
        item.status === 'overdue'
          ? 'Overdue'
          : item.status === 'due_today'
          ? 'Due Today'
          : 'Due Soon';
      return `
        <tr>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 14px; font-weight: 600; color: #0f172a;">${item.name}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #475569;">${item.dueDate}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 14px; font-weight: 700; text-align: right; color: #0f172a;">${item.amountFormatted}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: right;">
            <span style="display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; background: ${badgeBg};">${badgeLabel}</span>
          </td>
        </tr>
      `;
    })
    .join('');

  const textLines = items
    .map((i) => `- ${i.name}: ${i.amountFormatted} (Due ${i.dueDate} · ${i.status.replace('_', ' ')})`)
    .join('\n');

  return sendMail({
    to: email,
    subject: `Payment Reminder: ${count} essential ${count === 1 ? 'expense' : 'expenses'} due (${budgetName})`,
    text: `Hi ${name},\n\nYou have ${count} essential ${count === 1 ? 'expense' : 'expenses'} due for payment in "${budgetName}":\n\n${textLines}\n\nOpen FinanceFlowTracker to mark them as paid.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <div style="background: #059669; color: #ffffff; padding: 16px 20px; border-radius: 12px 12px 0 0; font-weight: 700; font-size: 18px;">
          FinanceFlowTracker · Payment Reminder
        </div>
        <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; padding: 24px; background: #ffffff;">
          <p style="margin: 0 0 10px; font-size: 15px;">Hi ${name},</p>
          <p style="margin: 0 0 18px; font-size: 14px; color: #475569;">
            You have <strong>${count} essential ${count === 1 ? 'expense' : 'expenses'}</strong> requiring attention in <strong>${budgetName}</strong>:
          </p>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #f8fafc; text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b;">
                <th style="padding: 8px;">Expense</th>
                <th style="padding: 8px;">Due Date</th>
                <th style="padding: 8px; text-align: right;">Amount</th>
                <th style="padding: 8px; text-align: right;">Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <p style="margin: 20px 0 0; font-size: 12px; color: #64748b;">
            Sign in to FinanceFlowTracker → Payment Checklist to mark these expenses as paid or adjust your reminder settings.
          </p>
        </div>
      </div>
    `,
  });
}
