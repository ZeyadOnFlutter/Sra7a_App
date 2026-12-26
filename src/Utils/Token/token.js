import jwt from 'jsonwebtoken';
import { roleEnum, signatureEnum, tokenTypeEnum } from '../Enums/user.enum.js';
import {
  JWT_EXPIRES_IN_ACCESS,
  JWT_EXPIRES_IN_REFRESH,
  JWT_USER_SECRET_ACCESS,
  JWT_USER_SECRET_REFRESH,
  JWT_ADMIN_SECRET_ACCESS,
  JWT_ADMIN_SECRET_REFRESH,
} from '../../../Config/config.service.js';
import { BadRequestException } from '../Response/error.response.js';
import { findById, findOne } from '../../DB/database.repository.js';
import UserModel from '../../DB/Models/user.mode.js';
import { v4 as uuidv4 } from 'uuid';
import TokenModel from '../../DB/Models/token.model.js';
export const generateToken = ({ payload, secretKey, options }) => {
  return jwt.sign(payload, secretKey, options);
};

export const verifyToken = ({ token, secretKey }) => {
  return jwt.verify(token, secretKey);
};

export const getSignature = ({ signatureLevel = signatureEnum.USER }) => {
  let signature = { accessSignature: undefined, refreshSignature: undefined };

  switch (signatureLevel) {
    case signatureEnum.ADMIN:
      signature = {
        accessSignature: JWT_ADMIN_SECRET_ACCESS,
        refreshSignature: JWT_ADMIN_SECRET_REFRESH,
      };
      break;
    case signatureEnum.USER:
      signature = {
        accessSignature: JWT_USER_SECRET_ACCESS,
        refreshSignature: JWT_USER_SECRET_REFRESH,
      };
      break;
    default:
      signature = {
        accessSignature: JWT_USER_SECRET_ACCESS,
        refreshSignature: JWT_USER_SECRET_REFRESH,
      };
  }
  return signature;
};

export const getNewLoginCredentials = async (user) => {
  const signature = await getSignature({
    signatureLevel: user.role != roleEnum.ADMIN ? signatureEnum.USER : signatureEnum.ADMIN,
  });

  console.log(signature);
  const jwtid = uuidv4();
  const accessToken = await generateToken({
    payload: { id: user._id },
    secretKey: signature.accessSignature,
    options: { expiresIn: JWT_EXPIRES_IN_ACCESS, jwtid },
  });
  const refreshToken = await generateToken({
    payload: { id: user._id },
    secretKey: signature.refreshSignature,
    options: { expiresIn: JWT_EXPIRES_IN_REFRESH, jwtid },
  });
  return {
    accessToken,
    refreshToken,
  };
};

export const decodedToken = async ({ authorization, tokenType = tokenTypeEnum.ACCESS }) => {
  const [Bearer, token] = authorization.split(' ') || [];

  if (!Bearer || !token) throw BadRequestException({ message: 'Invalid Token' });

  let signature = await getSignature({
    signatureLevel: Bearer === 'ADMIN' ? signatureEnum.ADMIN : signatureEnum.USER,
  });

  const decoded = verifyToken({
    token,
    secretKey:
      tokenType === tokenTypeEnum.ACCESS ? signature.accessSignature : signature.refreshSignature,
  });
  const isRevoked = await findOne({ model: TokenModel, filter: { jti: decoded.jti } });
  if (isRevoked) throw BadRequestException({ message: 'Token Revoked' });
  const user = await findById({ model: UserModel, id: decoded.id });
  if (!user) throw BadRequestException({ message: 'User Not Registred' });
  if ((user.changeCredentialTime?.getTime() ?? 0) > decoded.iat * 1000)
    throw BadRequestException({ message: 'Token Expired' });
  return {
    user,
    decoded,
  };
};
