import nodemailer from 'nodemailer';
import { USER_EMAIL, USER_PASS } from '../../../Config/config.service.js';

export async function sendEmail({
  to = '',
  subject = '',
  text = '',
  html = '',
  cc = '',
  bcc = '',
  attachtments = [],
}) {
  const transporter = nodemailer.createTransport({
    service: 'Gmail',
    auth: {
      user: USER_EMAIL,
      pass: USER_PASS,
    },
  });
  try {
    const info = await transporter.sendMail({
      from: `"Zeyad Ahmed" <${USER_EMAIL}>`,
      to,
      subject,
      cc,
      bcc,
      text,
      html,
      attachtments,
    });
    console.log('Message sent: %s', info.messageId);
  } catch (error) {
    console.error('Error while sending mail:', err);
  }
}
