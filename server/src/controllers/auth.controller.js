import { z } from 'zod';
import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  targetRole: z.string().trim().max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  targetRole: z.string().trim().max(80).nullable().optional(),
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, targetRole } = req.body;

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with that email already exists');
  }

  const user = new User({ name, email, targetRole: targetRole || null });
  await user.setPassword(password);
  await user.save();

  res.status(201).json({
    ok: true,
    data: { token: signToken(user._id), user: user.toPublic() },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await user.verifyPassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  res.json({ ok: true, data: { token: signToken(user._id), user: user.toPublic() } });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ ok: true, data: { user: req.user.toPublic() } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, targetRole } = req.body;
  if (name !== undefined) req.user.name = name;
  if (targetRole !== undefined) req.user.targetRole = targetRole;
  await req.user.save();

  res.json({ ok: true, data: { user: req.user.toPublic() } });
});
