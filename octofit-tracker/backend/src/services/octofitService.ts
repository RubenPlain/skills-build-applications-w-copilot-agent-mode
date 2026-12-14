import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw Object.assign(new Error('A valid activity payload is required'), { status: 400 });
  }

  const input = _input as Record<string, unknown>;
  const { userId, teamId, type, minutes } = input;

  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || typeof type !== 'string'
    || type.trim() === ''
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    throw Object.assign(new Error('Valid userId, teamId, type, and minutes are required'), { status: 400 });
  }

  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(teamId)) {
    throw Object.assign(new Error('userId and teamId must be valid ObjectIds'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);

  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }
  if (!team) {
    throw Object.assign(new Error('Team not found'), { status: 404 });
  }

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw Object.assign(new Error('A valid team payload is required'), { status: 400 });
  }

  const input = _input as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const mascot = typeof input.mascot === 'string' ? input.mascot.trim() : '';
  const memberIds = input.members === undefined ? [] : input.members;

  if (!name) {
    throw Object.assign(new Error('Team name is required'), { status: 400 });
  }
  if (!mascot) {
    throw Object.assign(new Error('Team mascot is required'), { status: 400 });
  }
  if (!Array.isArray(memberIds)) {
    throw Object.assign(new Error('Team members must be an array'), { status: 400 });
  }
  if (memberIds.some((memberId) => typeof memberId !== 'string' || !mongoose.isValidObjectId(memberId))) {
    throw Object.assign(new Error('Team members must be valid ObjectIds'), { status: 400 });
  }

  const members = [...new Set(memberIds as string[])];
  const foundUsers = await User.find({ _id: { $in: members } }).select('_id').lean();
  if (foundUsers.length !== members.length) {
    throw Object.assign(new Error('One or more team members were not found'), { status: 404 });
  }

  const team = await Team.create({ name, mascot, members });
  for (const memberId of members) {
    await User.updateOne({ _id: memberId }, { $set: { team: team._id } });
  }
  return team;
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().lean(),
    Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);

  const totalsByTeam = new Map(
    totals.map((entry) => [entry._id.toString(), entry.totalPoints]),
  );
  const leaderboard = teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totalsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));

  return leaderboard;
}

export async function suggestWorkouts(_userEmail: string) {
  const userEmail = _userEmail.trim();
  if (!userEmail) {
    throw Object.assign(new Error('User email is required'), { status: 400 });
  }

  const escapedEmail = userEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const user = await User.findOne({ email: { $regex: `^${escapedEmail}$`, $options: 'i' } }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const recentActivities = await Activity.find({ user: user._id })
    .sort({ occurredAt: -1 })
    .limit(5)
    .lean();

  const focusForActivity = (type: string) => {
    const normalizedType = type.toLowerCase();
    if (normalizedType === 'run' || normalizedType === 'cycle') return 'endurance';
    if (normalizedType === 'strength') return 'strength';
    return null;
  };

  const recentType = recentActivities.find((activity) => focusForActivity(activity.type))?.type;
  const preferredFocus = (recentType ? focusForActivity(recentType) : null)
    ?? (typeof user.fitnessGoal === 'string' ? user.fitnessGoal.toLowerCase() : null);
  const workouts = await Workout.find().lean();
  const matchingWorkout = preferredFocus
    ? workouts.find((workout) => workout.focus.toLowerCase() === preferredFocus)
      ?? workouts[0]
    : workouts[0];

  if (!matchingWorkout) return [];

  let reason: string;
  if (recentType) {
    reason = `Matches your recent ${recentType} activity and ${preferredFocus} fitness focus.`;
  } else if (preferredFocus) {
    reason = `Matches your ${preferredFocus} fitness goal.`;
  } else {
    reason = 'Recommended from available workout options.';
  }

  return [{ ...matchingWorkout, reason }];
}

export { User };
