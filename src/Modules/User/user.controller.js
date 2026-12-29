import { Router } from 'express';
import { authentication, authorization } from '../../MIddlewares/auth.middleware.js';
import * as userService from './user.service.js';
import { roleEnum, tokenTypeEnum } from '../../Utils/Enums/user.enum.js';
import {
  fileValidation,
  localFileUpload,
  validationMagicNumber,
} from '../../Utils/Multer/local.multer.js';

const router = Router();

router.get(
  '/profile',
  authentication({ tokenType: tokenTypeEnum.ACCESS }),
  authorization({ accessRoles: [roleEnum.ADMIN] }),
  userService.getProfile
);
router.patch(
  '/update-profile-pic',
  authentication({ tokenType: tokenTypeEnum.ACCESS }),
  authorization({ accessRoles: [roleEnum.ADMIN] }),
  localFileUpload({
    customPath: 'User',
    validation: fileValidation.documents,
  }).single('attachments'),
  userService.updateProfilePicture
);
router.patch(
  '/update-cover-pic',
  authentication({ tokenType: tokenTypeEnum.ACCESS }),
  authorization({ accessRoles: [roleEnum.ADMIN] }),
  localFileUpload({
    customPath: 'User',
    validation: fileValidation.documents,
  }).array('attachments', 10),
  validationMagicNumber(fileValidation.documents),
  userService.uploadCoverPicture
);
export default router;
