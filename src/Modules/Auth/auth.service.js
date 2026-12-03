import { CLIENT_ID } from '../../../Config/config.service.js';
import * as dbService from '../../DB/database.repository.js';
import UserModel from '../../DB/Models/user.mode.js';
import { hashEnum } from '../../Utils/Enums/security.enum.js';
import { providerEnum } from '../../Utils/Enums/user.enum.js';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '../../Utils/Response/error.response.js';
import successResponse from '../../Utils/Response/success.response.js';
import { decrypt, encrypt } from '../../Utils/Security/encryption.security.js';
import { compareHash, generateHash } from '../../Utils/Security/hash.security.js';
import { generateToken, getNewLoginCredentials, verifyToken } from '../../Utils/Token/token.js';
import { OAuth2Client } from 'google-auth-library';

export const signup = async (req, res) => {
  const { username, email, password, phone, gender, role, DOB } = req.body;

  const user = await dbService.findOne({ model: UserModel, filter: { email } });
  if (user) throw ConflictException({ message: 'User Already Exists' });
  const hashedPassword = await generateHash({ plainText: password, algorithm: hashEnum.Bcrypt });
  const encryptedPhone = encrypt(phone);
  const createdUser = await dbService.create({
    model: UserModel,
    data: [{ username, email, password: hashedPassword, phone: encryptedPhone, gender, role, DOB }],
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

  const user = await dbService.findOne({ model: UserModel, filter: { email } });
  if (!user) throw NotFoundException({ message: 'User Not Found' });
  const isMatch = await compareHash({
    plainText: password,
    cypherText: user.password,
    algorithm: hashEnum.Bcrypt,
  });
  if (!isMatch) throw NotFoundException({ message: 'Invalid Credentials' });
  if (user.phone) user.phone = decrypt(user.phone);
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
      successResponse({ res, data: { tokens } });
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
