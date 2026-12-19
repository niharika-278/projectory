import { facultyRepo } from '../repositories/facultyRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

// GET /api/faculty — list all faculty with expertise
export const listFaculty = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search = '', domain = '' } = req.query;
  const result = await facultyRepo.getFacultyList({ page: parseInt(page), limit: parseInt(limit), search, domain });
  res.json({ success: true, ...result });
});

// GET /api/faculty/:userId — get faculty profile
export const getFacultyProfile = asyncHandler(async (req, res) => {
  const profile = await facultyRepo.getProfile(parseInt(req.params.userId));
  if (!profile) throw new AppError('Faculty profile not found.', 404);
  const load = await facultyRepo.getSupervisionLoad(parseInt(req.params.userId));
  res.json({ success: true, profile, supervision: load });
});

// PUT /api/faculty/profile — faculty updates own profile
export const updateFacultyProfile = asyncHandler(async (req, res) => {
  const { expertise, ...profileData } = req.body;
  const fpId = await facultyRepo.upsertProfile(req.user.id, profileData);
  if (expertise && Array.isArray(expertise)) {
    await facultyRepo.setExpertise(fpId, expertise);
  }
  res.json({ success: true, message: 'Profile updated.' });
});

// GET /api/faculty/my-load — faculty sees own supervision load
export const getMyLoad = asyncHandler(async (req, res) => {
  const load = await facultyRepo.getSupervisionLoad(req.user.id);
  res.json({ success: true, load });
});

