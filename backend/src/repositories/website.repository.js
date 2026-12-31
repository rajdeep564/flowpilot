import { Website } from '../models/website.model.js';

export const createWebsite = (data) => Website.create(data);

export const findWebsitesByUser = (user) => Website.find({ user }).sort({ createdAt: -1 });

export const findUserWebsite = (user, id) => Website.findOne({ _id: id, user });

export const findUserWebsiteByUrl = (user, url) => Website.findOne({ user, url });

export const updateWebsiteSchedule = (user, id, schedule, nextRunAt) =>
  Website.updateOne({ _id: id, user }, { schedule, nextRunAt });

export const findDueWebsites = (now) =>
  Website.find({ nextRunAt: { $lte: now }, isPaused: { $ne: true } }).sort({ nextRunAt: 1 }).limit(500).populate('user');

// Matches the old time too, so a schedule the user just changed is not overwritten.
export const moveToNextRun = (id, currentRunAt, nextRunAt) =>
  Website.updateOne({ _id: id, nextRunAt: currentRunAt }, { nextRunAt });

export const countWebsites = (user) => Website.countDocuments({ user });

export const deleteWebsite = (user, id) => Website.deleteOne({ _id: id, user });

export const findOldestWebsites = (user, limit) =>
  Website.find({ user }).sort({ createdAt: 1, _id: 1 }).limit(limit).select('_id');

// The websites in `activeIds` run and all others are paused.
export const pauseAllExcept = async (user, activeIds) => {
  await Website.updateMany({ user, _id: { $nin: activeIds } }, { isPaused: true });
  await Website.updateMany({ user, _id: { $in: activeIds } }, { isPaused: false });
};

export const resumeAllWebsites = (user) => Website.updateMany({ user }, { isPaused: false });

export const replaceSchedules = (user, allowedSchedules, schedule, nextRunAt) =>
  Website.updateMany({ user, schedule: { $nin: allowedSchedules } }, { schedule, nextRunAt });

export const updateWebsiteUrl = (user, id, url) =>
  Website.findOneAndUpdate({ _id: id, user }, { url }, { returnDocument: 'after' });

export const countWebsitesByUser = (users) =>
  Website.aggregate([
    { $match: { user: { $in: users } } },
    { $group: { _id: '$user', count: { $sum: 1 } } },
  ]);
