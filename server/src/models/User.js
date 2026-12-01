import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    display_name: { type: String, default: 'User' },
    avatar_url: { type: String, default: null },
    currency: { type: String, default: 'TWD' },
    locale: { type: String, default: 'zh-TW' },
    opening_balance_minor: { type: Number, default: 0 },
    theme: { type: String, default: 'dark' },
    onboarding_complete: { type: Boolean, default: true },
    ai_consent: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

userSchema.methods.toProfileJSON = function () {
  return {
    id: this._id.toString(),
    email: this.email,
    display_name: this.display_name,
    avatar_url: this.avatar_url,
    currency: this.currency,
    locale: this.locale,
    opening_balance_minor: this.opening_balance_minor,
    theme: this.theme,
    onboarding_complete: this.onboarding_complete,
    ai_consent: this.ai_consent,
    created_at: this.created_at,
    updated_at: this.updated_at,
  }
}

export const User = mongoose.model('User', userSchema)
