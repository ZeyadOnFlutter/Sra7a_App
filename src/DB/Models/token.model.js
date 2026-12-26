import mongoose, { Schema } from 'mongoose';
import { genderEnum, providerEnum, roleEnum } from '../../Utils/Enums/user.enum.js';

const tokenSchema = new Schema(
  {
    jti: {
      type: String,
      required: true,
      uniqe: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    expiresIn: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);
tokenSchema.index({ expiresIn: 1 }, { expireAfterSeconds: 0 }); //ttl (time to live) index for automatic deletion of expired tokens
const TokenModel = mongoose.model('Token', tokenSchema);

export default TokenModel;
