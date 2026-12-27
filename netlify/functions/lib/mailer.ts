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
