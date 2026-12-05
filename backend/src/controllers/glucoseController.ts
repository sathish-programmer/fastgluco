import { Response } from 'express';
import { Types } from 'mongoose';
import { AuthRequest } from '../middlewares/authMiddleware';
import { GlucoseReading } from '../models/GlucoseReading';
import { FoodLog } from '../models/FoodLog';
import { GlucoseService } from '../services/glucoseService';
import { PaymentGatewayConfig } from '../models/PaymentGatewayConfig';

const DAY_MS = 24 * 60 * 60 * 1000;
// Raw points are returned up to this span. The user app (Dashboard.tsx) computes Time-in-Range,
// averages and spike % client-side from the returned points, and its 'month' view spans ~32 days,
// so raw is kept up to 35 days to keep those stats exact (~3.4k docs at 15-min CGM cadence).
const RAW_MAX_SPAN_MS = 35 * DAY_MS;
const HOURLY_MAX_SPAN_MS = 90 * DAY_MS;
const RAW_HARD_CAP = 100000; // safety cap on raw documents per response
const READING_FIELDS = '_id value timestamp source isTimestampEstimated';

/** Build the {userId, timestamp} filter shared by list + export. Returns null on invalid dates. */
function buildReadingFilter(userId: string | undefined, query: any): any | null {
  const { range, startDate, endDate } = query;
  const filter: any = { userId };
  const now = new Date();
  const limitDate = new Date();

  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) filter.timestamp.$gte = new Date(startDate as string);
    if (endDate) filter.timestamp.$lte = new Date(endDate as string);
    if ((filter.timestamp.$gte && isNaN(filter.timestamp.$gte.getTime())) ||
        (filter.timestamp.$lte && isNaN(filter.timestamp.$lte.getTime()))) {
      return null;
    }
  } else if (range === 'day') {
    limitDate.setHours(0, 0, 0, 0);
    filter.timestamp = { $gte: limitDate };
  } else if (range === 'week') {
    limitDate.setDate(now.getDate() - 7);
    filter.timestamp = { $gte: limitDate };
  } else if (range === 'month') {
    limitDate.setMonth(now.getMonth() - 1);
    filter.timestamp = { $gte: limitDate };
  }
  return filter;
}

function csvCell(v: any): string {
  if (v === undefined || v === null) return '';
  const str = String(v);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function writeChunk(res: Response, chunk: string): Promise<void> | void {
  if (!res.write(chunk)) {
    return new Promise(resolve => res.once('drain', resolve));
  }
}

export class GlucoseController {
  /**
   * Log manual glucose reading
   */
  public static async logManualReading(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { value, timestamp } = req.body;

      if (!value || isNaN(value) || value <= 0) {
        return res.status(400).json({ message: 'A valid glucose value (mg/dL) is required.' });
      }

      const logTime = timestamp ? new Date(timestamp) : new Date();

      const reading = new GlucoseReading({
        userId,
        value,
        timestamp: logTime,
        source: 'Manual'
      });

      await reading.save();

      // Trigger asynchronous re-analysis only for food logs around the logged reading window (+/- 4 hrs)
      // This eliminates the severe O(N) blocking loop and delivers sub-100ms response to the user.
      setImmediate(async () => {
        try {
          await GlucoseService.analyzeNearbyFoodLogs(userId!, logTime);
        } catch (err) {
          console.warn('[Background] Nearby food log analysis warning:', err);
        }
      });

      return res.status(201).json({
        message: 'Glucose reading logged successfully.',
        reading
      });
    } catch (error: any) {
      if (error.code === 11000) {
        return res.status(409).json({ message: 'A glucose reading already exists at this timestamp.' });
      }
      return res.status(500).json({ message: error.message || 'Error logging glucose.' });
    }
  }

  /**
   * Get glucose history for charts (Daily, Weekly, Monthly)
   */
  public static async getReadings(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const filter = buildReadingFilter(userId, req.query); // 'day' | 'week' | 'month' | 'all' or custom dates
      if (!filter) {
        return res.status(400).json({ message: 'Invalid startDate or endDate.' });
      }

      // Determine the effective span. Open-ended start (range=all / none) -> earliest reading.
      const now = Date.now();
      let spanStart: number | null = filter.timestamp?.$gte ? filter.timestamp.$gte.getTime() : null;
      const spanEnd: number = filter.timestamp?.$lte ? filter.timestamp.$lte.getTime() : now;
      if (spanStart === null) {
        const first = await GlucoseReading.findOne(filter).sort({ timestamp: 1 }).select('timestamp').lean();
        spanStart = first ? new Date(first.timestamp).getTime() : spanEnd;
      }
      const span = spanEnd - spanStart;

      // Downsampling is opt-in (?downsample=1). Without it every client gets raw readings as before,
      // so dashboard time-in-range / average / spike stats are computed from the real points.
      const wantsDownsample = ['1', 'true'].includes(String(req.query.downsample || '').toLowerCase());
      if (!wantsDownsample || span <= RAW_MAX_SPAN_MS) {
        // Raw points, chronological; served by the {userId:1, timestamp:1} index.
        const readings = await GlucoseReading.find(filter)
          .select(READING_FIELDS)
          .sort({ timestamp: 1 })
          .limit(RAW_HARD_CAP)
          .lean();
        return res.status(200).json(readings);
      }

      // Long spans: downsample into time buckets. Items keep { value, timestamp } (bucket avg /
      // bucket start) so the client chart + stats code works unchanged; min/max/count are extra.
      const bucketMs = span <= HOURLY_MAX_SPAN_MS ? 60 * 60 * 1000 : 4 * 60 * 60 * 1000;
      const match: any = { userId: new Types.ObjectId(String(userId)), isDeleted: false };
      if (filter.timestamp) match.timestamp = filter.timestamp;
      const tsMs = { $toLong: '$timestamp' };

      const readings = await GlucoseReading.aggregate([
        { $match: match }, // {userId, timestamp range} -> uses {userId:1, timestamp:1} index
        {
          $group: {
            _id: { $subtract: [tsMs, { $mod: [tsMs, bucketMs] }] },
            value: { $avg: '$value' },
            min: { $min: '$value' },
            max: { $max: '$value' },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } },
        { $limit: RAW_HARD_CAP },
        {
          $project: {
            _id: 0,
            timestamp: { $toDate: '$_id' },
            value: { $round: ['$value', 1] },
            min: 1,
            max: 1,
            count: 1,
            source: { $literal: 'CGM' },
            isAggregated: { $literal: true }
          }
        }
      ]);
      return res.status(200).json(readings);
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error fetching glucose readings.' });
    }
  }

  public static async getSpikeAnalysis(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { range, startDate, endDate } = req.query;

      // Opportunistically analyze pending unanalyzed food logs asynchronously without freezing HTTP latency
      setImmediate(async () => {
        try {
          const pendingLogs = await FoodLog.find({ userId, 'glucoseAnalysis.beforeGlucose': { $exists: false } }).limit(20);
          for (const pl of pendingLogs) {
            await GlucoseService.analyzeFoodLog(pl.id);
          }
        } catch (err) {
          console.warn('[Background] Pending food log spike analysis warning:', err);
        }
      });

      const query: any = {
        userId,
        'glucoseAnalysis.beforeGlucose': { $exists: true }
      };

      if (startDate && endDate) {
        const s = new Date(startDate as string);
        const e = new Date(endDate as string);
        e.setHours(23, 59, 59, 999);
        query.loggedAt = { $gte: s, $lte: e };
      } else if (range && range !== 'all') {
        const now = new Date();
        let limitDate = new Date();
        if (range === 'day') {
          limitDate.setHours(0, 0, 0, 0);
          query.loggedAt = { $gte: limitDate };
        } else if (range === 'week') {
          limitDate.setDate(now.getDate() - 7);
          query.loggedAt = { $gte: limitDate };
        } else if (range === 'month') {
          limitDate.setMonth(now.getMonth() - 1);
          query.loggedAt = { $gte: limitDate };
        }
      }

      const logs = await FoodLog.find(query).sort({ loggedAt: -1 });

      return res.status(200).json(logs);
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error fetching analysis report.' });
    }
  }

  public static async getTopFoods(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { range } = req.query;
      const analysisReport = await GlucoseService.getTopFoodsReport(userId!, range as string);
      const config = await PaymentGatewayConfig.findOne();
      return res.status(200).json({
        ...analysisReport,
        safeThreshold: config?.safeGlucoseThreshold ?? 90,
        moderateThreshold: config?.moderateGlucoseThreshold ?? 110
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error fetching top foods report.' });
    }
  }

  /**
   * Export Glucose Data as Abbott FreeStyle Libre format CSV
   */
  public static async exportAbbottFormatCSV(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const filter = buildReadingFilter(userId, req.query); // 'day' | 'week' | 'month' | 'all'
      if (!filter) {
        return res.status(400).json({ message: 'Invalid startDate or endDate.' });
      }
      const now = new Date();

      const foodFilter: any = { userId };
      if (filter.timestamp) {
        foodFilter.loggedAt = filter.timestamp;
      }

      // Stream rows from Mongo cursors instead of materializing everything in memory.
      const readingCursor = GlucoseReading.find(filter)
        .select('value timestamp')
        .sort({ timestamp: 1 })
        .lean()
        .cursor();

      res.status(200);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="Mito-Reboot-Report-${now.toISOString().split('T')[0]}.csv"`);
      res.setHeader('Cache-Control', 'no-store');

      let aborted = false;
      req.on('close', () => { if (!res.writableEnded) aborted = true; });

      try {
        // Headers match Libre View
        await writeChunk(res, 'Device,Serial Number,Device Timestamp,Record Type,Historic Glucose mg/dL,Scan Glucose mg/dL,Non-numeric Rapid-Acting Insulin,Rapid-Acting Insulin (units),Non-numeric Food,Carbohydrates (grams),Carbohydrates (servings),Non-numeric Long-Acting Insulin,Long-Acting Insulin (units),Notes,Strip Glucose mg/dL,Ketone mmol/L,Meal Insulin (units),Correction Insulin (units),User Change Insulin (units)\n');

        // Readings
        for await (const r of readingCursor) {
          if (aborted) break;
          const timestamp = new Date(r.timestamp).toISOString().replace('T', ' ').substring(0, 19); // YYYY-MM-DD HH:mm:ss
          await writeChunk(res, `FreeStyle LibreLink,App_Export,${timestamp},0,${r.value},,,,,,,,,,,,,,\n`);
        }

        // Food Logs
        if (!aborted) {
          const foodCursor = FoodLog.find(foodFilter)
            .select('name carbs loggedAt')
            .sort({ loggedAt: 1 })
            .lean()
            .cursor();
          for await (const f of foodCursor as any) {
            if (aborted) break;
            if (!f.loggedAt) continue;
            const timestamp = new Date(f.loggedAt).toISOString().replace('T', ' ').substring(0, 19);
            await writeChunk(res, `FreeStyle LibreLink,App_Export,${timestamp},5,,,,,${csvCell(f.name)},${csvCell(f.carbs)},,,,,,,,,\n`);
          }
        }
      } finally {
        await readingCursor.close().catch(() => {});
      }
      return res.end();

    } catch (error: any) {
      if (res.headersSent) {
        // Mid-stream failure: abort the connection so the client sees a truncated download, not a valid file.
        console.error('[GlucoseExport] stream error:', error?.message);
        return res.destroy(error);
      }
      return res.status(500).json({ message: error.message || 'Error generating export.' });
    }
  }
}
