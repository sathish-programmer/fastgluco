import { Request, Response } from 'express';
import HabitLog from '../models/HabitLog';
import { escapeRegex } from '../utils/escapeRegex';

// Users are in India; the server runs in UTC. "Same day" must be the user's calendar day,
// otherwise logs made between 00:00 and 05:30 IST land on the previous (UTC) day.
// Clients may send their offset (minutes east of UTC); older app builds fall back to IST.
const DEFAULT_TZ_OFFSET_MIN = 330;
const parseTzOffset = (raw: unknown): number => {
  const n = Number(raw);
  return Number.isFinite(n) && Math.abs(n) <= 14 * 60 ? n : DEFAULT_TZ_OFFSET_MIN;
};
const localDayBounds = (date: Date, offsetMin: number) => {
  const shifted = new Date(date.getTime() + offsetMin * 60000);
  shifted.setUTCHours(0, 0, 0, 0);
  const start = new Date(shifted.getTime() - offsetMin * 60000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
  return { start, end };
};
const localDayKey = (date: Date, offsetMin: number) =>
  new Date(date.getTime() + offsetMin * 60000).toISOString().slice(0, 10);

// Types where each save is its own record (several per day are normal), so they are
// never merged into an earlier same-day log nor collapsed to one per day in history.
const MULTI_ENTRY_TYPES = new Set(['cancerscreening']);
const isMultiEntryType = (type: unknown) => MULTI_ENTRY_TYPES.has(String(type || '').trim().toLowerCase());

export const logHabit = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { type, value, timestamp, source, tzOffsetMinutes } = req.body;

    if (!type || value === undefined) {
      return res.status(400).json({ message: 'Type and value are required' });
    }

    const parsedDate = timestamp ? new Date(timestamp) : new Date();
    const logDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    // Prevent duplicate entries for the same (user-local) calendar day and habit type
    const { start: startOfDay, end: endOfDay } = localDayBounds(logDate, parseTzOffset(tzOffsetMinutes));

    const existingLog = isMultiEntryType(type) ? null : await HabitLog.findOne({
      userId,
      type: { $regex: new RegExp(`^${escapeRegex(String(type))}$`, 'i') },
      // Match on the day the entry is *for* (timestamp). createdAt is only a fallback for legacy
      // docs without a timestamp; otherwise a backdated entry made today would be overwritten.
      $or: [
        { timestamp: { $gte: startOfDay, $lte: endOfDay } },
        { timestamp: { $exists: false }, createdAt: { $gte: startOfDay, $lte: endOfDay } }
      ]
    });

    if (existingLog) {
      if (
        typeof existingLog.value === 'object' && existingLog.value !== null && !Array.isArray(existingLog.value) &&
        typeof value === 'object' && value !== null && !Array.isArray(value)
      ) {
        const mergedAnswers = (existingLog.value.answers || value.answers) ? {
          ...(existingLog.value.answers || {}),
          ...(value.answers || {})
        } : undefined;
        existingLog.value = {
          ...existingLog.value,
          ...value,
          ...(mergedAnswers ? { answers: mergedAnswers } : {})
        };
      } else {
        existingLog.value = value;
      }
      existingLog.source = source || existingLog.source;
      existingLog.timestamp = logDate;
      await existingLog.save();
      return res.status(200).json(existingLog);
    }

    const newLog = new HabitLog({
      userId,
      type,
      value,
      source: source || 'manual',
      timestamp: logDate
    });

    await newLog.save();
    res.status(201).json(newLog);
  } catch (error) {
    console.error('Error logging habit:', error);
    res.status(500).json({ message: 'Error logging habit' });
  }
};

export const getRecentHabits = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { type, days, tzOffset } = req.query;
    const offsetMin = parseTzOffset(tzOffset);

    if (!type) {
      return res.status(400).json({ message: 'Type is required' });
    }

    const limitDays = (days && days !== 'all') ? parseInt(days as string, 10) : (days === 'all' ? 0 : 7);
    const startDate = localDayBounds(new Date(Date.now() - limitDays * 24 * 60 * 60 * 1000), offsetMin).start;

    const andConditions: any[] = [{ userId }];

    // Add date filter
    if (limitDays > 0) {
      andConditions.push({
        $or: [
          { timestamp: { $gte: startDate } },
          { timestamp: { $exists: false }, createdAt: { $gte: startDate } }
        ]
      });
    }

    if (type !== 'all') {
      const typeStr = String(type).trim().toLowerCase();
      if (typeStr === 'kitchen') {
        andConditions.push({
          $or: [
            { type: { $regex: /^kitchen/i } },
            { type: { $regex: /^environment/i }, 'value.answers.kitchenQ1': { $exists: true } },
            { type: { $regex: /^environment/i }, 'value.answers.kitchenQ4': { $exists: true } },
            { type: { $regex: /^environment/i }, 'value.answers.kitchenQ5': { $exists: true } },
            { type: { $regex: /^environment/i }, 'value.kitchenQ1': { $exists: true } },
            { type: { $regex: /^damage/i }, 'value.stepId': { $regex: /kitchen/i } }
          ]
        });
      } else if (typeStr === 'environmental' || typeStr === 'environment') {
        andConditions.push({
          $or: [
            { type: { $regex: /^environment/i } },
            { type: { $regex: /^kitchen/i } },
            { type: { $regex: /^damage/i } }
          ]
        });
      } else if (typeStr === 'substance' || typeStr === 'substances') {
        andConditions.push({ type: { $regex: /^substances?$/i } });
      } else if (typeStr === 'movement' || typeStr === 'exercise') {
        andConditions.push({ type: { $regex: /^(movement|exercise)$/i } });
      } else if (typeStr === 'breath' || typeStr === 'power_of_breath' || typeStr === 'breathwork') {
        andConditions.push({ type: { $regex: /^(breath|power_of_breath|breathwork)$/i } });
      } else if (typeStr === 'saferproducts' || typeStr === 'safer_products') {
        andConditions.push({ type: { $regex: /^safer_?products?$/i } });
      } else if (typeStr === 'genetic' || typeStr === 'genetics') {
        andConditions.push({ type: { $regex: /^genetics?$/i } });
      } else if (typeStr === 'antioxidant' || typeStr === 'antioxidants') {
        andConditions.push({
          $or: [
            { type: { $regex: /^antioxidants?$/i } },
            { type: { $regex: /^repair_habit$/i } }
          ]
        });
      } else if (typeStr === 'gastritis') {
        andConditions.push({ type: { $regex: /^(gastritis|gut_health)$/i } });
      } else if (typeStr === 'obesity' || typeStr === 'weight') {
        andConditions.push({ type: { $regex: /^(obesity|weight)$/i } });
      } else if (typeStr === 'diabetes' || typeStr === 'glycemic') {
        andConditions.push({ type: { $regex: /^(diabetes|glycemic)$/i } });
      } else if (typeStr === 'hypertension' || typeStr === 'htn') {
        andConditions.push({ type: { $regex: /^(hypertension|htn)$/i } });
      } else if (typeStr === 'cardiac' || typeStr === 'heart') {
        andConditions.push({ type: { $regex: /^(cardiac|heart)$/i } });
      } else if (typeStr === 'pcod' || typeStr === 'pcos') {
        andConditions.push({ type: { $regex: /^(pcod|pcos)$/i } });
      } else if (typeStr === 'parkinson' || typeStr === 'parkinsons') {
        andConditions.push({ type: { $regex: /^parkinsons?$/i } });
      } else if (typeStr === 'ageing' || typeStr === 'aging') {
        andConditions.push({ type: { $regex: /^ag(e)?ing$/i } });
      } else {
        andConditions.push({ type: { $regex: new RegExp(`^${escapeRegex(String(type))}$`, 'i') } });
      }
    }

    const logs = await HabitLog.find({ $and: andConditions }).lean().sort({ timestamp: -1 });

    // Deduplicate by day string (keep latest log per day for clean history)
    const seenDays = new Set<string>();
    const deduplicatedLogs = logs.filter(log => {
      if (isMultiEntryType(log.type)) return true;
      const dateKey = `${(log.type || '').toUpperCase()}_${localDayKey(new Date(log.timestamp || (log as any).createdAt), offsetMin)}`;
      if (seenDays.has(dateKey)) return false;
      seenDays.add(dateKey);
      return true;
    });

    res.json(deduplicatedLogs);
  } catch (error) {
    console.error('Error fetching habits:', error);
    res.status(500).json({ message: 'Error fetching habits' });
  }
};

export const deleteHabit = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;

    const log = await HabitLog.findOne({ _id: id, userId });
    
    if (!log) {
      return res.status(404).json({ message: 'Habit log not found or unauthorized' });
    }

    await HabitLog.findByIdAndDelete(id);
    res.json({ message: 'Habit log deleted successfully' });
  } catch (error) {
    console.error('Error deleting habit:', error);
    res.status(500).json({ message: 'Error deleting habit' });
  }
};
