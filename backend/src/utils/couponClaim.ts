import { Coupon } from '../models/Coupon';

/**
 * Atomically use one redemption of a coupon, only while it is under its maxRedemptions limit.
 * Returns false when the limit is already reached (no change made).
 */
export const claimCouponRedemption = async (code: string): Promise<boolean> => {
  const res = await Coupon.updateOne(
    {
      code,
      $or: [
        { maxRedemptions: { $exists: false } },
        { maxRedemptions: null },
        { $expr: { $lt: [{ $ifNull: ['$redemptionsCount', 0] }, '$maxRedemptions'] } }
      ]
    },
    { $inc: { redemptionsCount: 1 } }
  );
  return res.modifiedCount === 1;
};
