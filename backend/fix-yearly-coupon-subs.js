/**
 * Finds users who paid for a YEARLY plan with a discount coupon but were activated as
 * MONTHLY (30 days) because of the old `amount >= plan.yearlyPrice` billing-cycle guess.
 *
 * Read-only by default:   NODE_ENV=production node fix-yearly-coupon-subs.js
 * Apply the fix:          NODE_ENV=production node fix-yearly-coupon-subs.js --fix
 *
 * --fix sets each affected subscription to billingCycle 'yearly' with endDate = startDate + 365 days,
 * and re-activates it (status 'active') if that new end date is still in the future and the user
 * has no other active subscription (e.g. one an admin already granted manually).
 */
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

const envPath = process.env.NODE_ENV === 'production'
  ? path.join(__dirname, '.env.production')
  : path.join(__dirname, '.env');
dotenv.config({ path: envPath });

const FIX = process.argv.includes('--fix');
const DAY = 24 * 60 * 60 * 1000;

async function run() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error('No MONGODB_URI found');
    process.exit(1);
  }
  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  const plans = await db.collection('subscriptionplans').find({}).toArray();
  const planById = new Map(plans.map(p => [String(p._id), p]));

  // Successful, discounted transactions that activated a subscription
  const txns = await db.collection('paymenttransactions').find({
    status: 'success',
    subscriptionId: { $exists: true, $ne: null },
    discountAmount: { $gt: 0 }
  }).toArray();

  let affected = 0;
  for (const t of txns) {
    const plan = planById.get(String(t.planId));
    if (!plan || !plan.yearlyPrice) continue;
    // originalAmount is the pre-discount price; below the yearly price means it really was monthly
    if (Number(t.originalAmount) < Number(plan.yearlyPrice)) continue;

    const sub = await db.collection('usersubscriptions').findOne({ _id: t.subscriptionId });
    if (!sub || sub.billingCycle === 'yearly') continue;

    affected++;
    const user = await db.collection('users').findOne({ _id: t.userId }, { projection: { name: 1, mobileNumber: 1 } });
    const correctEnd = new Date(new Date(sub.startDate).getTime() + 365 * DAY);
    const otherActive = await db.collection('usersubscriptions').findOne({
      userId: t.userId,
      _id: { $ne: sub._id },
      status: { $in: ['active', 'trialing'] },
      endDate: { $gte: new Date() }
    });

    console.log([
      `user=${t.userId}`,
      `name=${(user && user.name) || '-'}`,
      `phone=${(user && user.mobileNumber) || '-'}`,
      `paid=Rs${t.amount} (orig Rs${t.originalAmount}, coupon ${t.couponCode || '-'})`,
      `paidOn=${new Date(t.createdAt).toISOString().slice(0, 10)}`,
      `savedEnd=${new Date(sub.endDate).toISOString().slice(0, 10)}`,
      `correctEnd=${correctEnd.toISOString().slice(0, 10)}`,
      `status=${sub.status}`,
      otherActive ? `NOTE: has another active sub until ${new Date(otherActive.endDate).toISOString().slice(0, 10)} (left as is)` : ''
    ].join(' | '));

    if (FIX) {
      const update = { billingCycle: 'yearly', endDate: correctEnd, nextBillingDate: correctEnd };
      if (!otherActive && correctEnd > new Date()) update.status = 'active';
      await db.collection('usersubscriptions').updateOne({ _id: sub._id }, { $set: update });
      await db.collection('paymenttransactions').updateOne({ _id: t._id }, { $set: { billingCycle: 'yearly' } });
      console.log('   -> fixed');
    }
  }

  console.log(`\n${affected} affected subscription(s).${FIX ? ' Fixed.' : ' Run again with --fix to correct them.'}`);
  await mongoose.disconnect();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
