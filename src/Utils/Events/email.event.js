import { EventEmitter } from 'node:events';
import { sendEmail } from '../Email/nodemailer.email.js';
import { emailSubject } from '../Enums/email.enum.js';
import { template } from './generateHTML.js';

export const emailEvent = new EventEmitter();

emailEvent.on('confirmEmail', async (data) => {
  await sendEmail({
    to: data.to,
    subject: emailSubject.confirmEmail,
    html: template(data.otp, data.firstName, emailSubject.confirmEmail),
  }).catch((err) => {
    console.log('Error Sending Confirm Email', err);
  });
});
emailEvent.on('forgetPassword', async (data) => {
  await sendEmail({
    to: data.to,
    subject: emailSubject.resetPassword,
    html: template(data.otp, data.firstName, emailSubject.resetPassword),
  }).catch((err) => {
    console.log('Error Sending Forget Password Email', err);
  });
});
emailEvent.on('twoStepVerification', async (data) => {
  await sendEmail({
    to: data.to,
    subject: emailSubject.twoStepVerification,
    html: template(data.otp, data.firstName, emailSubject.twoStepVerification),
  }).catch((err) => {
    console.log('Error Sending Two Step Verification Otp', err);
  });
});
