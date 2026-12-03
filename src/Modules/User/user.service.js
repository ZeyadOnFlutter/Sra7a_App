import { decrypt } from '../../Utils/Security/encryption.security.js';
import successResponse from '../../Utils/Response/success.response.js';

export const getProfile = async (req, res) => {
  return successResponse({ res, data: { user: req.user } });
};
