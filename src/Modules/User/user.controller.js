import { Router } from 'express';
import { authentication, authorization } from '../../MIddlewares/auth.middleware.js';
import * as userService from './user.service.js';
import { roleEnum, tokenTypeEnum } from '../../Utils/Enums/user.enum.js';

const router = Router();

router.get(
  '/profile',
  authentication({ tokenType: tokenTypeEnum.ACCESS }),
  authorization({ accessRoles: [roleEnum.ADMIN] }),
  userService.getProfile
);

export default router;
