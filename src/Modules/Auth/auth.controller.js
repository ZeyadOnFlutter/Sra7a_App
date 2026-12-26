import { Router } from 'express';
import * as authService from './auth.service.js';
import { authentication, authorization } from '../../MIddlewares/auth.middleware.js';
import { roleEnum, tokenTypeEnum } from '../../Utils/Enums/user.enum.js';
const router = Router();
router.post('/signup', authService.signup);
router.post('/login', authService.login);
router.post('/login-confirmation', authService.loginConfirmation);
router.patch('/confirm-email', authService.confirmEmail);
router.patch('/forget-password', authService.forgetPassword);
router.patch('/reset-password', authService.resetPassword);
router.post('/social-login', authService.loginWithGmail);
router.post(
  '/refresh',
  authentication({ tokenType: tokenTypeEnum.REFRESH }),
  authorization({ accessRoles: [roleEnum.ADMIN, roleEnum.USER] }),
  authService.refreshToken
);
router.post(
  '/logout',
  authentication({ tokenType: tokenTypeEnum.ACCESS }),
  authorization({ accessRoles: [roleEnum.ADMIN, roleEnum.USER] }),
  authService.logout
);
router.post(
  '/two-step-verification',
  authentication({ tokenType: tokenTypeEnum.ACCESS }),
  authorization({ accessRoles: [roleEnum.ADMIN, roleEnum.USER] }),
  authService.twoStepVerification
);
router.post(
  '/verify-two-step-verification',
  authentication({ tokenType: tokenTypeEnum.ACCESS }),
  authorization({ accessRoles: [roleEnum.ADMIN, roleEnum.USER] }),
  authService.verifyTwoStepVerification
);
export default router;
