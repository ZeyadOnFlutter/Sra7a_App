import { decrypt } from '../../Utils/Security/encryption.security.js';
import successResponse from '../../Utils/Response/success.response.js';
import { findByIdAndUpdate } from '../../DB/database.repository.js';
import UserModel from '../../DB/Models/user.mode.js';

export const getProfile = async (req, res) => {
  return successResponse({ res, data: { user: req.user } });
};
export const updateProfilePicture = async (req, res) => {
  const user = await findByIdAndUpdate({
    model: UserModel,
    id: req.user?._id,
    update: { profilePic: req.file?.finalPath },
  });
  return successResponse({ res, data: { user } });
};
export const uploadCoverPicture = async (req, res) => {
  const user = await findByIdAndUpdate({
    model: UserModel,
    id: req.user?._id,
    update: { coverPic: req.files?.map((file) => file.finalPath) },
  });
  return successResponse({ res, data: { user } });
};
