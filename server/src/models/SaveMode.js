import mongoose from 'mongoose'

const saveModeSchema = new mongoose.Schema(
  {
    user_id: { type: String, required: true, unique: true, index: true },
    saveModeEnabled: { type: Boolean, default: false },
    dailyLimitMinor: { type: Number, default: 50000 },
    weeklyTargetMinor: { type: Number, default: 200000 },
    savedThisWeekMinor: { type: Number, default: 0 },
    challenges: { type: Array, default: [] },
    cooldowns: { type: Array, default: [] },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

export const SaveMode = mongoose.model('SaveMode', saveModeSchema)
