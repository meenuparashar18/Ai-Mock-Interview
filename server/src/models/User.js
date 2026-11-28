import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    targetRole: { type: String, default: null },
    stats: {
      sessionsCompleted: { type: Number, default: 0 },
      bestScore: { type: Number, default: 0 },
      averageScore: { type: Number, default: 0 },
      lastSessionAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, 10);
};

userSchema.methods.verifyPassword = function verifyPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    targetRole: this.targetRole,
    stats: this.stats,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
