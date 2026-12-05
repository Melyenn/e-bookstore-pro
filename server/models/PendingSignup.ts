import { Schema, model, models, type Model } from 'mongoose';

/** A sign-up between "Send code" and a correct OTP. Users are only created once verified. */
export interface PendingSignupDoc {
  email: string;
  passwordHash: string;
  otpHash: string;
  attempts: number;
  lastSentAt: Date;
  expiresAt: Date;
}

const pendingSignupSchema = new Schema<PendingSignupDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, required: true, default: 0 },
    lastSentAt: { type: Date, required: true },
    // TTL index: MongoDB removes the document shortly after expiresAt (the code also checks it).
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false, collection: 'pendingSignups' },
);

export const PendingSignup: Model<PendingSignupDoc> =
  (models.PendingSignup as Model<PendingSignupDoc>) || model<PendingSignupDoc>('PendingSignup', pendingSignupSchema);
