import { roleEnum, tokenTypeEnum } from '../Utils/Enums/user.enum.js';
import { ForbiddenException } from '../Utils/Response/error.response.js';
import { decodedToken } from '../Utils/Token/token.js';

export const authentication = ({ tokenType = tokenTypeEnum.ACCESS }) => {
  return async (req, res, next) => {
    const { user, decoded } = await decodedToken({
      authorization: req.headers.authorization,
      tokenType,
    });
    req.user = user;
    req.decoded = decoded;
    return next();
  };
};

export const authorization = ({ accessRoles = [roleEnum.USER, roleEnum.ADMIN] }) => {
  return async (req, res, next) => {
    if (!accessRoles.includes(req.user.role))
      throw ForbiddenException({ message: 'Unauthorized Access' });
    return next();
  };
};
