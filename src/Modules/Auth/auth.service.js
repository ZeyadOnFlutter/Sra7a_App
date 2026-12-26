import { CLIENT_ID } from '../../../Config/config.service.js';
import * as dbService from '../../DB/database.repository.js';
import TokenModel from '../../DB/Models/token.model.js';
import UserModel from '../../DB/Models/user.mode.js';
import generateOtp from '../../Utils/Email/otp.js';
import { hashEnum } from '../../Utils/Enums/security.enum.js';
import { logoutTypeEnum, providerEnum } from '../../Utils/Enums/user.enum.js';
import { emailEvent } from '../../Utils/Events/email.event.js';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '../../Utils/Response/error.response.js';
import successResponse from '../../Utils/Response/success.response.js';
import { decrypt, encrypt } from '../../Utils/Security/encryption.security.js';
import { compareHash, generateHash } from '../../Utils/Security/hash.security.js';
import { getNewLoginCredentials } from '../../Utils/Token/token.js';
import { OAuth2Client } from 'google-auth-library';

export const signup = async (req, res) => {
  const { username, email, password, phone, gender, role, DOB } = req.body;

  const user = await dbService.findOne({ model: UserModel, filter: { email } });
  if (user) throw ConflictException({ message: 'User Already Exists' });
  const hashedPassword = await generateHash({ plainText: password, algorithm: hashEnum.Bcrypt });
  const encryptedPhone = encrypt(phone);
  const otp = generateOtp();
  const hashedOtp = await generateHash({
    plainText: JSON.stringify(otp),
    algorithm: hashEnum.Bcrypt,
  });
  const createdUser = await dbService.create({
    model: UserModel,
    data: [
      {
        username,
        email,
        password: hashedPassword,
        phone: encryptedPhone,
        gender,
        role,
        DOB,
        confirmEmailOtp: hashedOtp,
      },
    ],
  });
  emailEvent.emit('confirmEmail', {
    to: email,
    otp,
    firstName: username,
  });
  successResponse({
    res,
    statusCode: 201,
    data: { createdUser },
    message: 'User Created Successfully',
  });
};
export const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await dbService.findOneAndUpdate({
    model: UserModel,
    filter: { email, confirmEmail: { $exists: true } },
    update: { $unset: { changeCredentialTime: true } },
  });
  if (!user) throw NotFoundException({ message: 'User Not Found' });
  if (user.lockUntil && user.lockUntil > new Date()) {
    throw BadRequestException({ message: 'Account Locked. Try Again After 5 Minutes' });
  }
  const isMatch = await compareHash({
    plainText: password,
    cypherText: user.password,
    algorithm: hashEnum.Bcrypt,
  });
  if (!isMatch) {
    user.failedPasswordAttempts = (user.failedPasswordAttempts || 0) + 1;
    if (user.failedPasswordAttempts > 5) {
      user.lockUntil = new Date(Date.now() + 5 * 60 * 1000);
      user.failedPasswordAttempts = 0;
      await user.save();
      throw BadRequestException({ message: 'Account Locked. Try Again After 5 Minutes' });
    }
    await user.save();
    throw NotFoundException({ message: 'Invalid Credentials' });
  }
  if (user.failedPasswordAttempts || user.lockUntil) {
    await dbService.updateOne({
      model: UserModel,
      filter: { email },
      update: { $unset: { failedPasswordAttempts: true, lockUntil: true } },
    });
  }
  if (user.phone) user.phone = decrypt(user.phone);
  if (user.confirmTwoStepVerification) {
    const otp = generateOtp();
    const hashedOtp = await generateHash({
      plainText: JSON.stringify(otp),
      algorithm: hashEnum.Bcrypt,
    });
    await dbService.updateOne({
      model: UserModel,
      filter: { email },
      update: { loginTwoStepVerificationOtp: hashedOtp },
    });
    emailEvent.emit('twoStepVerification', {
      to: user.email,
      firstName: user.firstName,
      otp,
    });
    return successResponse({
      res,
      message: 'Check Your Email For Otp',
    });
  }
  const tokens = await getNewLoginCredentials(user);
  successResponse({
    res,
    data: { tokens },
  });
};
export const loginConfirmation = async (req, res) => {
  const { otp, email } = req.body;
  const user = await dbService.findOne({
    model: UserModel,
    filter: { email, loginTwoStepVerificationOtp: { $exists: true } },
  });
  if (!user) throw NotFoundException({ message: 'User Not Found' });
  const isOtpValid = await compareHash({
    plainText: JSON.stringify(otp),
    cypherText: user.loginTwoStepVerificationOtp,
    algorithm: hashEnum.Bcrypt,
  });
  if (!isOtpValid) throw BadRequestException({ message: 'Otp Invalid' });
  await dbService.updateOne({
    model: UserModel,
    filter: { email },
    update: {
      confirmloginTwoStepVerification: Date.now(),
      $unset: { loginTwoStepVerificationOtp: true },
    },
  });
  const tokens = await getNewLoginCredentials(user);
  successResponse({
    res,
    data: { tokens },
  });
};
export const refreshToken = async (req, res) => {
  const tokens = await getNewLoginCredentials(req.user);
  successResponse({ res, data: { tokens } });
};

async function verifyGoogleAccount({ idToken }) {
  const client = new OAuth2Client();
  const ticket = await client.verifyIdToken({
    idToken,
    audience: CLIENT_ID,
  });
  const payload = ticket.getPayload();
  return payload;
}

export const loginWithGmail = async (req, res) => {
  const { idToken } = req.body;
  const { email, picture, given_name, family_name, email_verified } = await verifyGoogleAccount({
    idToken,
  });
  if (!email_verified) throw BadRequestException({ message: 'Email Not Verified' });
  const user = await dbService.findOne({ model: UserModel, filter: { email } });
  if (user) {
    if (user.provider === providerEnum.GOOGLE) {
      const tokens = await getNewLoginCredentials(user);
      return successResponse({ res, data: { tokens } });
    }
  } else {
    const newUser = await dbService.create({
      model: UserModel,
      data: [
        {
          firstName: given_name,
          lastName: family_name,
          email,
          profilePic: picture,
          provider: providerEnum.GOOGLE,
        },
      ],
    });
    const tokens = await getNewLoginCredentials(newUser);
    successResponse({ res, statusCode: 201, data: { tokens } });
  }
};

export const confirmEmail = async (req, res) => {
  const { email, otp } = req.body;
  const user = await dbService.findOne({
    model: UserModel,
    filter: { email, confirmEmail: { $exists: false }, confirmEmailOtp: { $exists: true } },
  });
  if (!user) throw BadRequestException({ message: 'Invalid Account' });
  const isOtpValid = await compareHash({
    plainText: JSON.stringify(otp),
    cypherText: user.confirmEmailOtp,
    algorithm: hashEnum.Bcrypt,
  });
  if (!isOtpValid) throw BadRequestException({ message: 'Invalid Otp' });
  await dbService.updateOne({
    model: UserModel,
    filter: { email },
    update: { confirmEmail: Date.now(), $unset: { confirmEmailOtp: true } },
  });
  successResponse({
    res,
    message: 'Email Confirmed Successfully',
  });
};
export const forgetPassword = async (req, res) => {
  const { email } = req.body;
  const otp = generateOtp();
  const hashedOtp = await generateHash({
    plainText: JSON.stringify(otp),
    algorithm: hashEnum.Bcrypt,
  });
  const user = await dbService.findOneAndUpdate({
    model: UserModel,
    filter: { email, provider: providerEnum.SYSTEM, confirmEmail: { $exists: true } },
    update: { forgetPasswordOtp: hashedOtp },
  });
  if (!user) throw BadRequestException({ message: 'Invalid Account' });
  emailEvent.emit('forgetPassword', {
    to: user.email,
    firstName: user.firstName,
    otp,
  });
  successResponse({
    res,
    message: 'Check Your Email For Forget Password Otp',
  });
};
export const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;
  const user = await dbService.findOne({
    model: UserModel,
    filter: {
      email,
      provider: providerEnum.SYSTEM,
      confirmEmail: { $exists: true },
      forgetPasswordOtp: { $exists: true },
    },
  });
  if (!user) throw BadRequestException({ message: 'Invalid Account' });
  const isOtpValid = await compareHash({
    plainText: JSON.stringify(otp),
    cypherText: user.forgetPasswordOtp,
    algorithm: hashEnum.Bcrypt,
  });
  if (!isOtpValid) throw BadRequestException({ message: 'Invalid Otp' });
  const hashedPassword = await generateHash({ plainText: newPassword, algorithm: hashEnum.Bcrypt });
  await dbService.updateOne({
    model: UserModel,
    filter: { email },
    update: {
      password: hashedPassword,
      $unset: { forgetPasswordOtp: true },
    },
  });
  successResponse({
    res,
    message: 'Password Reset Successfully',
  });
};
export const logout = async (req, res) => {
  const { flag } = req.query;
  let status = 200;
  switch (flag) {
    case logoutTypeEnum.Logout:
      await dbService.create({
        model: TokenModel,
        data: [
          {
            jti: req.decoded.jti,
            userId: req.user._id,
            expiresIn: new Date(req.decoded.exp * 1000), // Convert exp to milliseconds
          },
        ],
      });
      status = 201;
      break;
    case logoutTypeEnum.LogoutFromAll:
      await dbService.updateOne({
        model: UserModel,
        filter: { _id: req.user._id },
        update: { changeCredentialTime: Date.now() },
      });
      status = 200;
      break;
    default:
      status = 400;
      throw BadRequestException({ message: 'Invalid Flag' });
  }
  successResponse({
    res,
    statusCode: status,
    message: 'Logged Out Successfully',
  });
};
export const twoStepVerification = async (req, res) => {
  const otp = generateOtp();
  const hashedOtp = await generateHash({
    plainText: JSON.stringify(otp),
    algorithm: hashEnum.Bcrypt,
  });
  const existedUser = await dbService.findOneAndUpdate({
    model: UserModel,
    filter: { email: req.user.email },
    update: { twoStepVerificationOtp: hashedOtp },
  });
  if (!existedUser) throw NotFoundException({ message: 'User Not Found' });
  emailEvent.emit('twoStepVerification', {
    to: existedUser.email,
    firstName: existedUser.firstName,
    otp,
  });
  successResponse({ res, message: 'Two Step Otp Sent Successfully' });
};
export const verifyTwoStepVerification = async (req, res) => {
  const { otp } = req.body;
  const user = await dbService.findOne({
    model: UserModel,
    filter: { email: req.user.email, twoStepVerificationOtp: { $exists: true } },
  });
  if (!user) throw NotFoundException({ message: 'User Not Found' });
  const isOtpValid = await compareHash({
    plainText: JSON.stringify(otp),
    cypherText: user.twoStepVerificationOtp,
    algorithm: hashEnum.Bcrypt,
  });
  if (!isOtpValid) throw BadRequestException({ message: 'Otp Invalid' });
  await dbService.updateOne({
    model: UserModel,
    filter: { email: user.email },
    update: { confirmTwoStepVerification: Date.now(), $unset: { twoStepVerificationOtp: true } },
  });
  successResponse({ res, message: 'Two Step Verified Successfully' });
};
