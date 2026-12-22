import { Response } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import { companyGstin, fitText, formatPdfDate } from '../utils/pdfHelpers';
import { AuthRequest } from '../middlewares/authMiddleware';
import { SubscriptionPlan } from '../models/SubscriptionPlan';
import { UserSubscription } from '../models/UserSubscription';
import { PaymentTransaction } from '../models/PaymentTransaction';
import { PaymentGatewayConfig } from '../models/PaymentGatewayConfig';
import { Invoice } from '../models/Invoice';
import { FCMService } from '../services/fcmService';
import { Coupon } from '../models/Coupon';
import { EmailService } from '../services/emailService';
import { User } from '../models/User';
import { AutoPayService } from '../services/autoPayService';
import { AutoPayAuditLog } from '../models/AutoPayAuditLog';
import { cacheService } from '../services/cacheService';
import { safeCompareHex } from '../utils/safeCompare';
import { claimCouponRedemption } from '../utils/couponClaim';

export class SubscriptionController {
  /**
   * List Active Plans for Users (Cached in Redis for fast load)
   */
  public static async listActivePlans(req: AuthRequest, res: Response) {
    try {
      const plans = await cacheService.remember('system:subscriptions:active-plans', 3600, async () => {
        return SubscriptionPlan.find({ isActive: true }).sort({ displayOrder: 1 }).lean();
      });
      return res.status(200).json(plans);
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error listing subscription plans.' });
    }
  }

  /**
   * Helper to detect if request originates strictly from native iOS App Store build (Capacitor iOS)
   * Apple Guideline 3.1.1 applies strictly to iOS App Store native builds, NOT Web or Android.
   */
  private static isIOSNativeApp(req: AuthRequest): boolean {
    const platformHeader = (req.headers['x-platform'] as string || '').toLowerCase().trim();
    if (platformHeader === 'ios') return true;
    if (platformHeader === 'android' || platformHeader === 'web') return false;

    const origin = (req.headers['origin'] as string || '').toLowerCase();
    const isNativeScheme = origin.startsWith('capacitor://') || origin.startsWith('ionic://');
    if (isNativeScheme && /iPhone|iPad|iPod/i.test(req.headers['user-agent'] || '')) {
      return true;
    }
    return false;
  }

  /**
   * Validate coupon code for a selected plan
   */
  public static async validateCoupon(req: AuthRequest, res: Response) {
    try {
      const { couponCode, planId, billingCycle } = req.body;
      if (!couponCode) {
        return res.status(400).json({ message: 'Coupon code is required.' });
      }

      const config = await PaymentGatewayConfig.findOne();
      const isIOS = SubscriptionController.isIOSNativeApp(req);
      if (isIOS && config && !config.enableIOSExternalPayments) {
        return res.status(403).json({ message: 'Promo code unlock is disabled on iOS.' });
      }

      const coupon = await Coupon.findOne({ 
        code: couponCode.trim().toUpperCase(),
        isActive: true,
        isDeleted: false
      });

      if (!coupon) {
        return res.status(400).json({ valid: false, message: 'Invalid or inactive coupon code.' });
      }

      // Check expiry date
      if (coupon.expiryDate && new Date(coupon.expiryDate) < new Date()) {
        return res.status(400).json({ valid: false, message: 'This coupon code has expired.' });
      }

      // Check max redemptions
      if (coupon.maxRedemptions !== undefined && coupon.redemptionsCount >= coupon.maxRedemptions) {
        return res.status(400).json({ valid: false, message: 'This coupon code has reached its usage limit.' });
      }

      let originalPrice = 0;
      let discountAmount = 0;
      let finalAmount = 0;
      let hasPlanDetails = false;

      if (planId && billingCycle) {
        const plan = await SubscriptionPlan.findById(planId);
        if (plan && plan.isActive) {
          hasPlanDetails = true;
          originalPrice = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
          if (coupon.discountType === 'percentage') {
            discountAmount = parseFloat(((originalPrice * coupon.discountValue) / 100).toFixed(2));
          } else {
            discountAmount = coupon.discountValue;
          }

          // Limit discount to originalPrice
          if (discountAmount > originalPrice) {
            discountAmount = originalPrice;
          }

          finalAmount = parseFloat((originalPrice - discountAmount).toFixed(2));
        }
      }

      // Fetch global settings config (already loaded above)
      const gstPercentage = config ? config.gstPercentage : 18;
      const isInclusive = config ? (config.subscriptionGstInclusive ?? true) : true;
      let gstAmount = 0;
      let totalAmount = 0;
      let taxableBaseAmount = finalAmount;

      if (hasPlanDetails) {
        if (isInclusive) {
          totalAmount = finalAmount;
          taxableBaseAmount = gstPercentage > 0
            ? parseFloat((totalAmount / (1 + gstPercentage / 100)).toFixed(2))
            : totalAmount;
          gstAmount = parseFloat((totalAmount - taxableBaseAmount).toFixed(2));
        } else {
          taxableBaseAmount = finalAmount;
          gstAmount = parseFloat(((taxableBaseAmount * gstPercentage) / 100).toFixed(2));
          totalAmount = parseFloat((taxableBaseAmount + gstAmount).toFixed(2));
        }
      }

      return res.status(200).json({
        valid: true,
        couponCode: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        ...(hasPlanDetails ? {
          discountAmount,
          originalAmount: originalPrice,
          finalAmount,
          taxableBaseAmount,
          gstPercentage,
          gstAmount,
          totalAmount,
          subscriptionGstInclusive: isInclusive
        } : {}),
        message: `Coupon '${coupon.code}' is valid.`
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error validating coupon.' });
    }
  }

  /**
   * Get Current Active Subscription & Billing History
   */
  public static async getCurrentSubscription(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const now = new Date();

      // Find active user subscription:
      // If trialing: trialEndDate must be in the future.
      // If active: endDate must be in the future.
      const subscription = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing'] },
        $or: [
          { status: 'trialing', trialEndDate: { $gte: now } },
          { status: 'active', endDate: { $gte: now } }
        ]
      }).sort({ createdAt: -1 });

      let planDetails = null;
      if (subscription) {
        planDetails = await SubscriptionPlan.findById(subscription.planId);
      }

      // Check if user has a cancelled subscription
      const cancelledSubscription = !subscription
        ? await UserSubscription.findOne({ userId, status: 'cancelled' }).sort({ createdAt: -1 })
        : null;

      // Check if user has already used their 48-hour free trial
      const previousTrial = await UserSubscription.findOne({
        userId,
        trialStartDate: { $exists: true, $ne: null }
      });
      const hasUsedTrial = !!previousTrial;
      const canStartTrial = !subscription && !hasUsedTrial;

      let trialHoursRemaining = 0;
      if (subscription && subscription.status === 'trialing' && subscription.trialEndDate) {
        const msLeft = new Date(subscription.trialEndDate).getTime() - now.getTime();
        trialHoursRemaining = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60)));
      }

      // Fetch payment and invoice histories
      const invoices = await Invoice.find({ userId }).sort({ createdAt: -1 });
      const transactions = await PaymentTransaction.find({ userId }).sort({ createdAt: -1 });

      // Fetch global settings config
      const config = await PaymentGatewayConfig.findOne();
      const subscriptionsRequired = config ? config.enableSubscriptions : true;
      const gstPercentage = config ? config.gstPercentage : 18;
      const subscriptionGstInclusive = config ? (config.subscriptionGstInclusive ?? true) : true;

      return res.status(200).json({
        subscription,
        cancelledSubscription: cancelledSubscription || null,
        plan: planDetails,
        invoices,
        transactions,
        subscriptionsRequired,
        gstPercentage,
        subscriptionGstInclusive,
        canStartTrial,
        hasUsedTrial,
        trialHoursRemaining
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error fetching subscription details.' });
    }
  }

  /**
   * Start 48-Hour Free Trial
   */
  public static async startFreeTrial(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Authentication required.' });
      }

      const now = new Date();

      // Check if user already has an active subscription or valid trial
      const existingActive = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing', 'cancelled'] },
        $or: [
          { status: 'trialing', trialEndDate: { $gte: now } },
          { status: { $in: ['active', 'cancelled'] }, endDate: { $gte: now } }
        ]
      });

      if (existingActive) {
        return res.status(400).json({
          message: existingActive.status === 'trialing'
            ? 'Your 48-hour free trial is already active!'
            : 'You already have an active subscription.',
          subscription: existingActive
        });
      }

      // Check if user already used their free trial
      const previousTrial = await UserSubscription.findOne({
        userId,
        trialStartDate: { $exists: true, $ne: null }
      });

      if (previousTrial) {
        return res.status(400).json({
          message: 'You have already used your free trial. Please subscribe to continue enjoying full access.',
          hasUsedTrial: true
        });
      }

      // Find the single active plan
      const plan = await SubscriptionPlan.findOne({ isActive: true, isDeleted: false }).sort({ displayOrder: 1 });
      if (!plan) {
        return res.status(404).json({ message: 'No active subscription plan found.' });
      }

      // Trial duration: exactly 48 hours
      const trialHours = (plan as any).trialHours || (plan.trialDays ? plan.trialDays * 24 : 48);
      const trialEndDate = new Date(now.getTime() + trialHours * 60 * 60 * 1000);

      // Disable any expired/old records to prevent conflicts
      await UserSubscription.updateMany(
        { userId, status: { $in: ['active', 'trialing'] } },
        { $set: { status: 'expired' } }
      );

      const subscription = new UserSubscription({
        userId,
        planId: plan._id,
        billingCycle: 'yearly',
        status: 'trialing',
        startDate: now,
        endDate: trialEndDate,
        trialStartDate: now,
        trialEndDate,
        cancelAtPeriodEnd: false
      });

      await subscription.save();

      // Dispatch FCM Push Notification
      FCMService.sendPushNotification(
        userId,
        '48-Hour Free Trial Activated!',
        `Enjoy full access to ${plan.name} features for the next 48 hours!`,
        'SubscriptionActivated' as any
      ).catch(() => {});

      return res.status(200).json({
        message: 'Your 48-hour free trial has been activated successfully!',
        subscription,
        plan
      });
    } catch (error: any) {
      console.error('Error starting free trial:', error);
      return res.status(500).json({ message: error.message || 'Error activating free trial.' });
    }
  }

  /**
   * Resolve the billing cycle a transaction was purchased for.
   * Uses the stored billingCycle; falls back (legacy records) to the pre-discount originalAmount,
   * so coupon-discounted yearly purchases are not mis-detected as monthly.
   */
  private static resolveTransactionCycle(transaction: any, plan: any): 'monthly' | 'yearly' {
    if (transaction?.billingCycle === 'yearly' || transaction?.billingCycle === 'monthly') {
      return transaction.billingCycle;
    }
    const reference = typeof transaction?.originalAmount === 'number' ? transaction.originalAmount : transaction?.amount;
    return reference >= plan.yearlyPrice ? 'yearly' : 'monthly';
  }

  /**
   * Mock payment verification is only allowed outside production AND when Razorpay is not configured.
   */
  private static isMockPaymentAllowed(config: any): boolean {
    if (process.env.NODE_ENV === 'production') return false;
    const razorpayEnabled = !!(config && config.enablePayments && config.razorpayKeyId && config.razorpayKeySecret);
    return !razorpayEnabled;
  }

  public static async createOrder(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { planId, billingCycle, couponCode, enableAutoPay } = req.body; // billingCycle = 'monthly' | 'yearly'
      const isAutoPay = Boolean(enableAutoPay);

      if (!planId || !billingCycle) {
        return res.status(400).json({ message: 'Plan ID and billing cycle are required.' });
      }

      // Fetch gateway configuration details early for hardblock check
      const config = await PaymentGatewayConfig.findOne();
      const isIOS = SubscriptionController.isIOSNativeApp(req);
      if (isIOS && config && !config.enableIOSExternalPayments) {
        return res.status(403).json({ message: 'External subscription payments disabled on iOS.' });
      }

      const plan = await SubscriptionPlan.findById(planId);
      if (!plan || !plan.isActive) {
        return res.status(404).json({ message: 'Subscription plan not found or inactive.' });
      }

      const normalizedCycle: 'monthly' | 'yearly' = billingCycle === 'yearly' ? 'yearly' : 'monthly';
      const price = normalizedCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
      if (price <= 0) {
        return res.status(400).json({ message: 'Invalid price calculation.' });
      }

      // 1. Coupon validation and discount math
      let finalPrice = price;
      let discountAmount = 0;
      let appliedCouponCode = '';

      if (couponCode) {
        const coupon = await Coupon.findOne({
          code: couponCode.trim().toUpperCase(),
          isActive: true,
          isDeleted: false
        });

        if (coupon) {
          // Check expiry date
          const isExpired = coupon.expiryDate && new Date(coupon.expiryDate) < new Date();
          // Check max redemptions
          const isLimitReached = coupon.maxRedemptions !== undefined && coupon.redemptionsCount >= coupon.maxRedemptions;

          if (!isExpired && !isLimitReached) {
            appliedCouponCode = coupon.code;
            if (coupon.discountType === 'percentage') {
              discountAmount = parseFloat(((price * coupon.discountValue) / 100).toFixed(2));
            } else {
              discountAmount = coupon.discountValue;
            }
            if (discountAmount > price) {
              discountAmount = price;
            }
            finalPrice = parseFloat((price - discountAmount).toFixed(2));
          }
        }
      }

      const useRazorpay = !!(config && config.enablePayments && config.razorpayKeyId && config.razorpayKeySecret);
      const gstPercentage = config ? config.gstPercentage : 18;

      // 2. Handle Zero-Amount (100% discount free bypass)
      if (finalPrice <= 0) {
        // A 100%-off coupon grants the plan immediately, so claim the redemption atomically first
        if (appliedCouponCode && !(await claimCouponRedemption(appliedCouponCode))) {
          return res.status(400).json({ message: 'This coupon has reached its redemption limit.' });
        }
        const mockOrderId = `free_order_${Date.now()}_${Math.round(Math.random() * 1000)}`;
        
        // Save successful free transaction
        const transaction = new PaymentTransaction({
          userId,
          planId: plan._id,
          amount: 0,
          originalAmount: price,
          discountAmount: price,
          couponCode: appliedCouponCode,
          currency: 'INR',
          gateway: 'mock',
          gatewayOrderId: mockOrderId,
          gatewayPaymentId: `free_redeem_${Date.now()}`,
          billingCycle: normalizedCycle,
          status: 'success'
        });

        await transaction.save();

        // Activate immediately
        const subscription = await SubscriptionController.activateSubscriptionForUser(
          userId!,
          plan,
          normalizedCycle,
          appliedCouponCode
        );

        transaction.subscriptionId = subscription._id as any;
        await transaction.save();

        // (coupon redemption was already claimed above)

        // Write Invoice
        await SubscriptionController.generateInvoice(userId!, transaction, plan, subscription);

        // FCM Alerts
        await FCMService.sendPushNotification(
          userId!,
          'Subscription Activated (Promo)!',
          `Your subscription to ${plan.name} has been successfully activated for free!`,
          'SubscriptionActivated' as any
        );

        return res.status(201).json({
          gateway: 'free',
          orderId: mockOrderId,
          amount: 0,
          planName: plan.name,
          subscription
        });
      }
      const isInclusive = config ? (config.subscriptionGstInclusive ?? true) : true;
      let baseAmount = finalPrice;
      let gstAmount = 0;
      let totalAmountCharged = finalPrice;

      if (isInclusive) {
        totalAmountCharged = finalPrice;
        baseAmount = gstPercentage > 0
          ? parseFloat((totalAmountCharged / (1 + gstPercentage / 100)).toFixed(2))
          : totalAmountCharged;
        gstAmount = parseFloat((totalAmountCharged - baseAmount).toFixed(2));
      } else {
        baseAmount = finalPrice;
        gstAmount = parseFloat(((baseAmount * gstPercentage) / 100).toFixed(2));
        totalAmountCharged = parseFloat((baseAmount + gstAmount).toFixed(2));
      }

      // Calculate next billing date
      const nextBillingDate = new Date();
      if (normalizedCycle === 'monthly') {
        nextBillingDate.setDate(nextBillingDate.getDate() + 30);
      } else {
        nextBillingDate.setDate(nextBillingDate.getDate() + 365);
      }

      if (useRazorpay) {
        const instance = new Razorpay({
          key_id: config.razorpayKeyId!,
          key_secret: config.razorpayKeySecret!
        });

        if (isAutoPay) {
          // --- Razorpay AutoPay Subscription Mode ---
          const rzpPlanId = await AutoPayService.ensureRazorpayPlan(
            instance,
            plan,
            normalizedCycle,
            totalAmountCharged
          );

          const rzpSub: any = await instance.subscriptions.create({
            plan_id: rzpPlanId,
            total_count: normalizedCycle === 'yearly' ? 10 : 120,
            customer_notify: 1,
            quantity: 1,
            notes: {
              userId: userId!.toString(),
              planId: plan._id.toString(),
              billingCycle: normalizedCycle,
              couponCode: appliedCouponCode,
              enableAutoPay: 'true'
            }
          });

          // Save pending transaction linked to this subscription ID
          const transaction = new PaymentTransaction({
            userId,
            planId: plan._id,
            amount: totalAmountCharged,
            originalAmount: price,
            discountAmount: discountAmount,
            couponCode: appliedCouponCode,
            currency: 'INR',
            gateway: 'razorpay',
            gatewayOrderId: `sub_${rzpSub.id}`,
            gatewaySubscriptionId: rzpSub.id,
            isRecurring: false,
            billingCycle: normalizedCycle,
            status: 'pending'
          });

          await transaction.save();

          return res.status(201).json({
            gateway: 'razorpay',
            subscriptionMode: true,
            subscriptionId: rzpSub.id,
            keyId: config.razorpayKeyId,
            amount: Math.round(totalAmountCharged * 100),
            currency: 'INR',
            planName: plan.name,
            billingCycle: normalizedCycle,
            autoPayEnabled: true,
            baseAmount,
            gstAmount,
            totalAmountCharged,
            recurringAmount: totalAmountCharged,
            nextBillingDate
          });
        } else {
          // --- One-Time Razorpay Order Mode ---
          const orderOptions = {
            amount: Math.round(totalAmountCharged * 100), // paise
            currency: 'INR',
            receipt: `rcpt_${Date.now()}_${Math.floor(Math.random() * 1000)}`
          };

          const razorpayOrder = await instance.orders.create(orderOptions);

          const transaction = new PaymentTransaction({
            userId,
            planId: plan._id,
            amount: totalAmountCharged,
            originalAmount: price,
            discountAmount: discountAmount,
            couponCode: appliedCouponCode,
            currency: 'INR',
            gateway: 'razorpay',
            gatewayOrderId: razorpayOrder.id,
            billingCycle: normalizedCycle,
            status: 'pending'
          });

          await transaction.save();

          return res.status(201).json({
            gateway: 'razorpay',
            subscriptionMode: false,
            keyId: config.razorpayKeyId,
            orderId: razorpayOrder.id,
            amount: orderOptions.amount,
            currency: orderOptions.currency,
            planName: plan.name,
            billingCycle: normalizedCycle,
            autoPayEnabled: false,
            baseAmount,
            gstAmount,
            totalAmountCharged
          });
        }
      } else {
        // --- Local Mock Checkout Mode ---
        if (isAutoPay) {
          const mockSubId = `mock_sub_${Date.now()}_${Math.round(Math.random() * 1000)}`;

          const transaction = new PaymentTransaction({
            userId,
            planId: plan._id,
            amount: totalAmountCharged,
            originalAmount: price,
            discountAmount: discountAmount,
            couponCode: appliedCouponCode,
            currency: 'INR',
            gateway: 'mock',
            gatewayOrderId: `sub_${mockSubId}`,
            gatewaySubscriptionId: mockSubId,
            billingCycle: normalizedCycle,
            status: 'pending'
          });

          await transaction.save();

          return res.status(201).json({
            gateway: 'mock',
            subscriptionMode: true,
            subscriptionId: mockSubId,
            amount: Math.round(totalAmountCharged * 100),
            currency: 'INR',
            planName: plan.name,
            billingCycle: normalizedCycle,
            autoPayEnabled: true,
            baseAmount,
            gstAmount,
            totalAmountCharged,
            recurringAmount: totalAmountCharged,
            nextBillingDate
          });
        } else {
          const mockOrderId = `mock_order_${Date.now()}_${Math.round(Math.random() * 1000)}`;

          const transaction = new PaymentTransaction({
            userId,
            planId: plan._id,
            amount: totalAmountCharged,
            originalAmount: price,
            discountAmount: discountAmount,
            couponCode: appliedCouponCode,
            currency: 'INR',
            gateway: 'mock',
            gatewayOrderId: mockOrderId,
            billingCycle: normalizedCycle,
            status: 'pending'
          });

          await transaction.save();

          return res.status(201).json({
            gateway: 'mock',
            subscriptionMode: false,
            orderId: mockOrderId,
            amount: Math.round(totalAmountCharged * 100),
            currency: 'INR',
            planName: plan.name,
            billingCycle: normalizedCycle,
            autoPayEnabled: false,
            baseAmount,
            gstAmount,
            totalAmountCharged
          });
        }
      }
    } catch (error: any) {
      console.error('Checkout creation error:', error);
      const errMsg = error.error?.description || error.message || 'Error initializing order.';
      return res.status(500).json({ message: errMsg });
    }
  }

  /**
   * Verify Razorpay Payment Signature (Supports both One-time orders and AutoPay recurring subscriptions)
   */
  public static async verifyPayment(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { 
        razorpay_order_id, 
        razorpay_payment_id, 
        razorpay_signature,
        razorpay_subscription_id 
      } = req.body;

      if (!razorpay_payment_id || !razorpay_signature || (!razorpay_order_id && !razorpay_subscription_id)) {
        return res.status(400).json({ message: 'Missing payment signature verification components.' });
      }

      // Fetch gateway configurations
      const config = await PaymentGatewayConfig.findOne();

      const isIOS = SubscriptionController.isIOSNativeApp(req);
      if (isIOS && config && !config.enableIOSExternalPayments) {
        return res.status(403).json({ message: 'Payment verification is disabled on iOS.' });
      }

      if (!config || !config.razorpayKeySecret) {
        return res.status(500).json({ message: 'Razorpay keys not configured.' });
      }

      const isAutoPay = Boolean(razorpay_subscription_id);

      if (isAutoPay) {
        // --- 1. AutoPay Subscription Verification ---
        const expectedSubSignature = crypto
          .createHmac('sha256', config.razorpayKeySecret)
          .update(`${razorpay_payment_id}|${razorpay_subscription_id}`)
          .digest('hex');
        const isValid = safeCompareHex(expectedSubSignature, razorpay_signature);

        if (!isValid) {
          return res.status(400).json({ message: 'Invalid AutoPay cryptographic signature verification failed.' });
        }

        // Find transaction by gatewaySubscriptionId or gatewayOrderId
        let transaction: any = await PaymentTransaction.findOne({
          gatewaySubscriptionId: razorpay_subscription_id,
          userId
        });

        if (!transaction) {
          transaction = await PaymentTransaction.findOne({
            gatewayOrderId: `sub_${razorpay_subscription_id}`,
            userId
          });
        }

        if (!transaction) {
          return res.status(404).json({ message: 'AutoPay transaction record not found.' });
        }

        // Claim the payment once: a replayed or duplicate verify must not grant another period
        const claimedAutoPay = await SubscriptionController.claimTransaction(transaction._id, {
          status: 'success',
          gatewayPaymentId: razorpay_payment_id,
          gatewaySubscriptionId: razorpay_subscription_id,
          gatewaySignature: razorpay_signature
        });
        if (!claimedAutoPay) {
          return res.status(200).json({
            message: 'Payment already verified.',
            subscription: await SubscriptionController.currentSubscriptionFor(userId!, transaction)
          });
        }
        transaction = claimedAutoPay;

        try {
        const plan = await SubscriptionPlan.findById(transaction.planId);
        if (!plan) return res.status(404).json({ message: 'Plan details not found.' });

        if (transaction.couponCode) {
          await Coupon.updateOne(
            { code: transaction.couponCode },
            { $inc: { redemptionsCount: 1 } }
          );
        }

        // Fetch mandate details (card, upi, bank) from Razorpay
        let mandateDetails: any = undefined;
        if (config.razorpayKeyId) {
          const rzpInstance = AutoPayService.getRazorpayClient(config);
          if (rzpInstance) {
            mandateDetails = await AutoPayService.fetchMandateDetails(rzpInstance, razorpay_payment_id);
          }
        }

        const billingCycle = SubscriptionController.resolveTransactionCycle(transaction, plan);
        const subscription = await SubscriptionController.activateSubscriptionForUser(
          userId!,
          plan,
          billingCycle,
          transaction.couponCode,
          {
            autoPayEnabled: true,
            mandateStatus: 'active',
            razorpaySubscriptionId: razorpay_subscription_id,
            razorpayPaymentId: razorpay_payment_id,
            recurringAmount: transaction.amount,
            mandateDetails
          }
        );

        transaction.subscriptionId = subscription._id as any;
        await transaction.save();

        // Write Invoice
        await SubscriptionController.generateInvoice(userId!, transaction, plan, subscription);

        // Audit Log
        await AutoPayAuditLog.create({
          userId: subscription.userId,
          subscriptionId: subscription._id,
          razorpaySubscriptionId: razorpay_subscription_id,
          razorpayPaymentId: razorpay_payment_id,
          event: 'AUTOPAY_ACTIVATED',
          status: 'active',
          amount: transaction.amount,
          billingCycle,
          details: `AutoPay enabled during checkout for ${plan.name} (${billingCycle}). Recurring ₹${transaction.amount}.`,
          metadata: { mandateDetails }
        });

        // Notifications
        await FCMService.sendPushNotification(
          userId!,
          'Subscription & AutoPay Activated!',
          `Your subscription to ${plan.name} with AutoPay is active! Recurring ₹${transaction.amount} / ${billingCycle}.`,
          'SubscriptionActivated' as any
        );

        const user = await User.findById(userId);
        if (user && user.email) {
          EmailService.sendAutoPayEnabledEmail(
            user.email,
            user.name || 'Valued Patient',
            plan.name,
            transaction.amount,
            billingCycle,
            subscription.endDate
          ).catch(() => {});
        }

        return res.status(200).json({
          message: 'AutoPay payment verified and subscription activated.',
          subscription
        });
        } catch (activationErr) {
          // Let a retry fulfil it again
          await SubscriptionController.releaseClaim(transaction._id);
          throw activationErr;
        }
      } else {
        // --- 2. Standard One-Time Order Verification ---
        const hash = crypto
          .createHmac('sha256', config.razorpayKeySecret)
          .update(`${razorpay_order_id}|${razorpay_payment_id}`)
          .digest('hex');

        if (!safeCompareHex(hash, razorpay_signature)) {
          return res.status(400).json({ message: 'Invalid cryptographic signature verification failed.' });
        }

        const transaction = await PaymentTransaction.findOne({ gatewayOrderId: razorpay_order_id, userId });
        if (!transaction) {
          return res.status(404).json({ message: 'Payment transaction record not found.' });
        }

        const result = await SubscriptionController.fulfillOneTimePayment(transaction._id, {
          paymentId: razorpay_payment_id,
          signature: razorpay_signature
        });
        if (result.status === 'no-plan') return res.status(404).json({ message: 'Plan details not found.' });

        return res.status(200).json({
          message: result.status === 'already' ? 'Payment already verified.' : 'Payment verified and subscription activated.',
          subscription: result.subscription
        });
      }
    } catch (error: any) {
      console.error('Payment verification error:', error);
      return res.status(500).json({ message: error.message || 'Error verifying payment.' });
    }
  }

  /**
   * Mock Verification Route (when payments are sandbox/disabled)
   */
  public static async verifyMockPayment(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { orderId, subscriptionId } = req.body;

      if (!orderId && !subscriptionId) {
        return res.status(400).json({ message: 'Order ID or Subscription ID is required.' });
      }

      const config = await PaymentGatewayConfig.findOne();
      if (!SubscriptionController.isMockPaymentAllowed(config)) {
        return res.status(404).json({ message: 'Not found' });
      }
      const isIOS = SubscriptionController.isIOSNativeApp(req);
      if (isIOS && config && !config.enableIOSExternalPayments) {
        return res.status(403).json({ message: 'Mock payment verification is disabled on iOS.' });
      }

      let transaction = null;
      if (subscriptionId) {
        transaction = await PaymentTransaction.findOne({
          $or: [
            { gatewaySubscriptionId: subscriptionId, userId },
            { gatewayOrderId: `sub_${subscriptionId}`, userId }
          ]
        });
      } else {
        transaction = await PaymentTransaction.findOne({ gatewayOrderId: orderId, userId });
      }

      if (!transaction || transaction.gateway !== 'mock') {
        return res.status(404).json({ message: 'Transaction record not found.' });
      }

      if (transaction.status !== 'pending') {
        return res.status(400).json({ message: 'Transaction is already processed.' });
      }

      const isAutoPay = Boolean(subscriptionId || transaction.gatewaySubscriptionId);
      transaction.status = 'success';
      transaction.gatewayPaymentId = `mock_pay_${Date.now()}`;
      await transaction.save();

      const plan = await SubscriptionPlan.findById(transaction.planId);
      if (!plan) return res.status(404).json({ message: 'Associated plan details not found.' });

      if (transaction.couponCode) {
        await Coupon.updateOne(
          { code: transaction.couponCode },
          { $inc: { redemptionsCount: 1 } }
        );
      }

      const cycle = SubscriptionController.resolveTransactionCycle(transaction, plan);
      const subscription = await SubscriptionController.activateSubscriptionForUser(
        userId!, 
        plan, 
        cycle,
        transaction.couponCode,
        {
          autoPayEnabled: isAutoPay,
          mandateStatus: isAutoPay ? 'active' : 'none',
          razorpaySubscriptionId: isAutoPay ? (subscriptionId || transaction.gatewaySubscriptionId) : undefined,
          razorpayPaymentId: transaction.gatewayPaymentId,
          recurringAmount: transaction.amount,
          mandateDetails: isAutoPay ? { method: 'upi', authType: 'Mock UPI AutoPay', bank: 'HDFC' } : undefined
        }
      );

      transaction.subscriptionId = subscription._id as any;
      await transaction.save();

      await SubscriptionController.generateInvoice(userId!, transaction, plan, subscription);

      if (isAutoPay) {
        await AutoPayAuditLog.create({
          userId: subscription.userId,
          subscriptionId: subscription._id,
          razorpaySubscriptionId: subscriptionId || transaction.gatewaySubscriptionId,
          event: 'AUTOPAY_ACTIVATED_MOCK',
          status: 'active',
          amount: transaction.amount,
          billingCycle: cycle,
          details: `Mock AutoPay activated for ${plan.name} (${cycle}).`
        });
      }

      await FCMService.sendPushNotification(
        userId!,
        isAutoPay ? 'Subscription & AutoPay Activated (Mock)!' : 'Subscription Activated (Mock)!',
        `Your ${plan.name} subscription has been created. Enjoy premium features!`,
        'SubscriptionActivated' as any
      );

      return res.status(200).json({
        message: 'Mock payment verified successfully.',
        subscription
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error processing mock payment.' });
    }
  }

  /**
   * Self Cancel Auto Renew Options
   */
  public static async cancelSubscription(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const now = new Date();

      const subscription = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing'] },
        $or: [
          { status: 'trialing', trialEndDate: { $gte: now } },
          { status: 'active', endDate: { $gte: now } }
        ]
      });

      if (!subscription) {
        return res.status(404).json({ message: 'No active subscription or free trial found to cancel.' });
      }

      subscription.cancelAtPeriodEnd = true;
      subscription.status = 'cancelled';
      subscription.endDate = now;
      if (subscription.trialEndDate) {
        subscription.trialEndDate = now;
      }
      await subscription.save();

      // Send Cancellation Email
      const user = await mongoose.model('User').findById(userId);

      if (user && user.email) {
        EmailService.sendCancellationEmail(user.email, user.name || 'Mito_Reboot User', now.toISOString()).catch(console.error);
      }

      return res.status(200).json({
        message: 'Subscription has been cancelled. Access has been deactivated.',
        subscription
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error cancelling subscription.' });
    }
  }

  /**
   * Reactivate Auto Renew (Resume Subscription)
   */
  public static async reactivateSubscription(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const now = new Date();

      const subscription = await UserSubscription.findOne({
        userId,
        status: 'cancelled'
      }).sort({ createdAt: -1 });

      if (!subscription) {
        return res.status(404).json({ message: 'No cancelled subscription found to reactivate.' });
      }

      const plan = await SubscriptionPlan.findById(subscription.planId);
      const isYearly = subscription.billingCycle === 'yearly';
      const days = isYearly ? 365 : 30;

      subscription.cancelAtPeriodEnd = false;
      subscription.status = 'active';
      subscription.startDate = now;
      subscription.endDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      await subscription.save();

      return res.status(200).json({
        message: 'Subscription reactivated successfully!',
        subscription,
        plan
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error reactivating subscription.' });
    }
  }

  /**
   * GET /api/subscriptions/autopay/status
   * Get AutoPay status, mandate details, next scheduled deduction, and billing history for the current user.
   */
  public static async getAutoPayStatus(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const now = new Date();

      const subscription = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing'] },
        $or: [
          { status: 'trialing', trialEndDate: { $gte: now } },
          { status: 'active', endDate: { $gte: now } }
        ]
      }).sort({ createdAt: -1 });

      if (!subscription) {
        return res.status(200).json({
          hasSubscription: false,
          autoPayEnabled: false,
          mandateStatus: 'none',
          message: 'No active subscription found.'
        });
      }

      const plan = await SubscriptionPlan.findById(subscription.planId);

      // Fetch transaction history
      const transactions = await PaymentTransaction.find({
        userId,
        $or: [
          { subscriptionId: subscription._id },
          { gatewaySubscriptionId: subscription.razorpaySubscriptionId }
        ]
      }).sort({ createdAt: -1 });

      // Fetch audit logs
      const auditLogs = await AutoPayAuditLog.find({
        subscriptionId: subscription._id
      }).sort({ createdAt: -1 }).limit(10);

      const config = await PaymentGatewayConfig.findOne();
      const gstPercentage = config ? config.gstPercentage : 18;
      const isInclusive = config ? (config.subscriptionGstInclusive ?? true) : true;
      const basePrice = subscription.billingCycle === 'yearly' ? (plan?.yearlyPrice || 999) : (plan?.monthlyPrice || 99);
      let recurringAmount = subscription.recurringAmount;
      if (!recurringAmount) {
        if (isInclusive) {
          recurringAmount = basePrice;
        } else {
          recurringAmount = parseFloat((basePrice * (1 + gstPercentage / 100)).toFixed(2));
        }
      }

      return res.status(200).json({
        hasSubscription: true,
        autoPayEnabled: Boolean(subscription.autoPayEnabled),
        mandateStatus: subscription.mandateStatus || 'none',
        billingCycle: subscription.billingCycle,
        recurringAmount,
        nextBillingDate: subscription.nextBillingDate || subscription.endDate,
        lastBillingDate: subscription.lastBillingDate,
        mandateDetails: subscription.mandateDetails,
        lastPaymentStatus: subscription.lastPaymentStatus,
        lastFailureReason: subscription.lastFailureReason,
        subscriptionEndDate: subscription.endDate,
        plan: plan ? {
          name: plan.name,
          monthlyPrice: plan.monthlyPrice,
          yearlyPrice: plan.yearlyPrice
        } : null,
        history: transactions,
        auditLogs
      });
    } catch (error: any) {
      console.error('Error fetching AutoPay status:', error);
      return res.status(500).json({ message: error.message || 'Error fetching AutoPay status.' });
    }
  }

  /**
   * POST /api/subscriptions/autopay/setup
   * Initialize mandate authorization for existing subscribers.
   */
  public static async setupExistingAutoPay(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const now = new Date();

      const subscription = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing'] },
        $or: [
          { status: 'trialing', trialEndDate: { $gte: now } },
          { status: 'active', endDate: { $gte: now } }
        ]
      }).sort({ createdAt: -1 });

      if (!subscription) {
        return res.status(404).json({ message: 'No active subscription found to enable AutoPay.' });
      }

      if (subscription.autoPayEnabled && subscription.mandateStatus === 'active') {
        return res.status(400).json({ message: 'AutoPay is already active for your subscription.' });
      }

      const plan = await SubscriptionPlan.findById(subscription.planId);
      if (!plan || !plan.isActive) {
        return res.status(404).json({ message: 'Subscription plan not found or inactive.' });
      }

      const config = await PaymentGatewayConfig.findOne();
      const isIOS = SubscriptionController.isIOSNativeApp(req);
      if (isIOS && config && !config.enableIOSExternalPayments) {
        return res.status(403).json({ message: 'External subscription payments disabled on iOS.' });
      }

      const useRazorpay = !!(config && config.enablePayments && config.razorpayKeyId && config.razorpayKeySecret);
      const gstPercentage = config ? config.gstPercentage : 18;
      const isInclusive = config ? (config.subscriptionGstInclusive ?? true) : true;
      const basePrice = subscription.billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;

      let recurringAmount = basePrice;
      if (!isInclusive) {
        recurringAmount = parseFloat((basePrice * (1 + gstPercentage / 100)).toFixed(2));
      }

      // First recurring charge is scheduled for when the current subscription expires!
      const startAtTimestamp = Math.floor(new Date(subscription.endDate).getTime() / 1000);
      const nowTimestamp = Math.floor(Date.now() / 1000);
      const validStartAt = startAtTimestamp > nowTimestamp + 300 ? startAtTimestamp : undefined;

      if (useRazorpay) {
        const instance = new Razorpay({
          key_id: config.razorpayKeyId!,
          key_secret: config.razorpayKeySecret!
        });

        const rzpPlanId = await AutoPayService.ensureRazorpayPlan(
          instance,
          plan,
          subscription.billingCycle,
          recurringAmount
        );

        const subOptions: any = {
          plan_id: rzpPlanId,
          total_count: subscription.billingCycle === 'yearly' ? 10 : 120,
          customer_notify: 1,
          quantity: 1,
          notes: {
            userId: userId!.toString(),
            planId: plan._id.toString(),
            userSubscriptionId: subscription._id.toString(),
            flow: 'enable_autopay_existing'
          }
        };

        if (validStartAt) {
          subOptions.start_at = validStartAt;
        }

        const rzpSub: any = await instance.subscriptions.create(subOptions);

        return res.status(200).json({
          gateway: 'razorpay',
          subscriptionId: rzpSub.id,
          keyId: config.razorpayKeyId,
          amount: Math.round(recurringAmount * 100),
          currency: 'INR',
          planName: plan.name,
          billingCycle: subscription.billingCycle,
          recurringAmount,
          nextBillingDate: subscription.endDate
        });
      } else {
        // Local Mock Mode
        const mockSubId = `mock_mandate_${Date.now()}_${Math.round(Math.random() * 1000)}`;

        return res.status(200).json({
          gateway: 'mock',
          subscriptionId: mockSubId,
          amount: Math.round(recurringAmount * 100),
          currency: 'INR',
          planName: plan.name,
          billingCycle: subscription.billingCycle,
          recurringAmount,
          nextBillingDate: subscription.endDate
        });
      }
    } catch (error: any) {
      console.error('Error setting up existing AutoPay mandate:', error);
      const errMsg = error.error?.description || error.message || 'Error setting up AutoPay mandate.';
      return res.status(500).json({ message: errMsg });
    }
  }

  /**
   * POST /api/subscriptions/autopay/verify-mandate
   * Verify mandate authorization signature for existing subscribers.
   */
  public static async verifyExistingMandate(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = req.body;

      if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
        return res.status(400).json({ message: 'Missing mandate verification components.' });
      }

      const config = await PaymentGatewayConfig.findOne();
      if (!config || !config.razorpayKeySecret) {
        return res.status(500).json({ message: 'Razorpay keys not configured.' });
      }

      const isValid = AutoPayService.verifySubscriptionSignature(
        razorpay_payment_id,
        razorpay_subscription_id,
        razorpay_signature,
        config.razorpayKeySecret
      );

      if (!isValid) {
        return res.status(400).json({ message: 'Invalid AutoPay mandate cryptographic signature.' });
      }

      const subscription = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing'] }
      }).sort({ createdAt: -1 });

      if (!subscription) {
        return res.status(404).json({ message: 'Active subscription record not found.' });
      }

      const plan = await SubscriptionPlan.findById(subscription.planId);
      const gstPercentage = config.gstPercentage || 18;
      const isInclusive = config.subscriptionGstInclusive ?? true;
      const basePrice = subscription.billingCycle === 'yearly' ? (plan?.yearlyPrice || 999) : (plan?.monthlyPrice || 99);
      let recurringAmount = basePrice;
      if (!isInclusive) {
        recurringAmount = parseFloat((basePrice * (1 + gstPercentage / 100)).toFixed(2));
      }

      // Fetch payment details
      let mandateDetails: any = undefined;
      const rzpInstance = AutoPayService.getRazorpayClient(config);
      if (rzpInstance) {
        mandateDetails = await AutoPayService.fetchMandateDetails(rzpInstance, razorpay_payment_id);
      }

      subscription.autoPayEnabled = true;
      subscription.mandateStatus = 'active';
      subscription.razorpaySubscriptionId = razorpay_subscription_id;
      subscription.razorpayPaymentId = razorpay_payment_id;
      subscription.recurringAmount = recurringAmount;
      subscription.nextBillingDate = subscription.endDate;
      if (mandateDetails) {
        subscription.mandateDetails = mandateDetails;
      }
      await subscription.save();

      // Audit Log
      await AutoPayAuditLog.create({
        userId: subscription.userId,
        subscriptionId: subscription._id,
        razorpaySubscriptionId: razorpay_subscription_id,
        razorpayPaymentId: razorpay_payment_id,
        event: 'AUTOPAY_ENABLED_EXISTING',
        status: 'active',
        amount: recurringAmount,
        billingCycle: subscription.billingCycle,
        details: `AutoPay mandate authorized for existing subscription (${subscription.billingCycle}). Next deduction scheduled for ${subscription.endDate.toLocaleDateString()}.`,
        metadata: { mandateDetails }
      });

      // Alerts
      await FCMService.sendPushNotification(
        userId!,
        'AutoPay Enabled!',
        `AutoPay has been activated! Your next deduction of ₹${recurringAmount} is scheduled for ${subscription.endDate.toLocaleDateString()}.`,
        'SubscriptionActivated' as any
      );

      const user = await User.findById(userId);
      if (user && user.email && plan) {
        EmailService.sendAutoPayEnabledEmail(
          user.email,
          user.name || 'Valued Patient',
          plan.name,
          recurringAmount,
          subscription.billingCycle,
          subscription.endDate
        ).catch(() => {});
      }

      return res.status(200).json({
        message: 'AutoPay mandate successfully verified and activated!',
        subscription
      });
    } catch (error: any) {
      console.error('Error verifying mandate authorization:', error);
      return res.status(500).json({ message: error.message || 'Error verifying mandate authorization.' });
    }
  }

  /**
   * POST /api/subscriptions/autopay/mock-verify-mandate
   * Mock verify mandate authorization in sandbox/test mode.
   */
  public static async mockVerifyExistingMandate(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { subscriptionId } = req.body;

      const gatewayConfig = await PaymentGatewayConfig.findOne();
      if (!SubscriptionController.isMockPaymentAllowed(gatewayConfig)) {
        return res.status(404).json({ message: 'Not found' });
      }

      const subscription = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing'] }
      }).sort({ createdAt: -1 });

      if (!subscription) {
        return res.status(404).json({ message: 'Active subscription record not found.' });
      }

      const plan = await SubscriptionPlan.findById(subscription.planId);
      const recurringAmount = subscription.billingCycle === 'yearly'
        ? (plan?.yearlyPrice || 999)
        : (plan?.monthlyPrice || 99);

      subscription.autoPayEnabled = true;
      subscription.mandateStatus = 'active';
      subscription.razorpaySubscriptionId = subscriptionId || `mock_sub_${Date.now()}`;
      subscription.razorpayPaymentId = `mock_mandate_pay_${Date.now()}`;
      subscription.recurringAmount = recurringAmount;
      subscription.nextBillingDate = subscription.endDate;
      subscription.mandateDetails = {
        method: 'upi',
        authType: 'Mock UPI AutoPay',
        bank: 'HDFC'
      };
      await subscription.save();

      await AutoPayAuditLog.create({
        userId: subscription.userId,
        subscriptionId: subscription._id,
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        event: 'AUTOPAY_ENABLED_MOCK',
        status: 'active',
        amount: recurringAmount,
        billingCycle: subscription.billingCycle,
        details: 'Mock AutoPay mandate enabled for existing subscription.'
      });

      await FCMService.sendPushNotification(
        userId!,
        'AutoPay Enabled (Mock)!',
        `AutoPay has been activated! Your next deduction of ₹${recurringAmount} is scheduled for ${subscription.endDate.toLocaleDateString()}.`,
        'SubscriptionActivated' as any
      );

      return res.status(200).json({
        message: 'Mock AutoPay mandate enabled successfully!',
        subscription
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error processing mock mandate.' });
    }
  }

  /**
   * POST /api/subscriptions/autopay/cancel
   * Disable AutoPay mandate. The user's paid subscription remains active until its existing expiry date!
   */
  public static async disableAutoPay(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const now = new Date();

      const subscription = await UserSubscription.findOne({
        userId,
        status: { $in: ['active', 'trialing'] },
        $or: [
          { status: 'trialing', trialEndDate: { $gte: now } },
          { status: 'active', endDate: { $gte: now } }
        ]
      }).sort({ createdAt: -1 });

      if (!subscription) {
        return res.status(404).json({ message: 'No active subscription found to disable AutoPay.' });
      }

      if (!subscription.autoPayEnabled && subscription.mandateStatus !== 'active') {
        return res.status(400).json({ message: 'AutoPay is not currently enabled for your subscription.' });
      }

      const config = await PaymentGatewayConfig.findOne();

      // Cancel recurring mandate on Razorpay if configured
      if (subscription.razorpaySubscriptionId && config) {
        await AutoPayService.cancelRazorpayMandate(subscription.razorpaySubscriptionId, config);
      }

      const previousMandateId = subscription.razorpaySubscriptionId;
      subscription.autoPayEnabled = false;
      subscription.mandateStatus = 'cancelled';
      subscription.cancelledAt = new Date();
      subscription.cancellationReason = req.body.reason || 'User disabled AutoPay';
      // CRITICAL: Paid subscription status and endDate are NOT shortened or cancelled!
      await subscription.save();

      // Audit Log
      await AutoPayAuditLog.create({
        userId: subscription.userId,
        subscriptionId: subscription._id,
        razorpaySubscriptionId: previousMandateId,
        event: 'AUTOPAY_DISABLED',
        status: 'cancelled',
        details: `AutoPay disabled by user. Paid subscription remains valid until ${subscription.endDate.toLocaleDateString()}.`
      });

      const plan = await SubscriptionPlan.findById(subscription.planId);
      const user = await User.findById(userId);

      // Push notification
      await FCMService.sendPushNotification(
        userId!,
        'AutoPay Cancelled',
        `AutoPay has been disabled. Your premium access remains active until ${subscription.endDate.toLocaleDateString()}.`,
        'General' as any
      );

      // Email notification
      if (user && user.email && plan) {
        EmailService.sendAutoPayDisabledEmail(
          user.email,
          user.name || 'Valued Patient',
          plan.name,
          subscription.endDate
        ).catch(() => {});
      }

      return res.status(200).json({
        message: `AutoPay has been disabled. Your premium features remain active until ${new Date(subscription.endDate).toLocaleDateString('en-IN')}.`,
        subscription
      });
    } catch (error: any) {
      console.error('Error disabling AutoPay:', error);
      return res.status(500).json({ message: error.message || 'Error disabling AutoPay.' });
    }
  }

  // --- INTERNAL UTILITIES ---

  /**
   * Atomically mark a transaction as fulfilled. Returns the updated transaction, or null when it was
   * already fulfilled (by an earlier verify, a replay, or the Razorpay webhook).
   * Transactions activated before fulfilledAt existed are recognised by their subscriptionId.
   */
  private static async claimTransaction(transactionId: any, set: Record<string, any>): Promise<any | null> {
    return PaymentTransaction.findOneAndUpdate(
      { _id: transactionId, fulfilledAt: { $exists: false }, subscriptionId: { $exists: false } },
      { $set: { ...set, fulfilledAt: new Date() } },
      { new: true }
    );
  }

  private static async releaseClaim(transactionId: any): Promise<void> {
    await PaymentTransaction.updateOne(
      { _id: transactionId, subscriptionId: { $exists: false } },
      { $unset: { fulfilledAt: 1 } }
    ).catch(() => {});
  }

  private static async currentSubscriptionFor(userId: string, transaction: any): Promise<any> {
    if (transaction?.subscriptionId) {
      const linked = await UserSubscription.findById(transaction.subscriptionId);
      if (linked) return linked;
    }
    return UserSubscription.findOne({ userId, status: { $in: ['active', 'trialing'] } }).sort({ createdAt: -1 });
  }

  /**
   * Grant a one-time (non-AutoPay) subscription payment exactly once. Used by verify-payment and by
   * the Razorpay webhook (payment.captured), whichever arrives first.
   */
  public static async fulfillOneTimePayment(
    transactionId: any,
    payment: { paymentId: string; signature?: string }
  ): Promise<{ status: 'fulfilled' | 'already' | 'no-plan'; subscription?: any }> {
    const existing: any = await PaymentTransaction.findById(transactionId);
    if (!existing) return { status: 'already' };
    const userId = String(existing.userId);

    const transaction: any = await SubscriptionController.claimTransaction(transactionId, {
      status: 'success',
      gatewayPaymentId: payment.paymentId,
      ...(payment.signature ? { gatewaySignature: payment.signature } : {})
    });
    if (!transaction) {
      return { status: 'already', subscription: await SubscriptionController.currentSubscriptionFor(userId, existing) };
    }

    try {
      const plan = await SubscriptionPlan.findById(transaction.planId);
      if (!plan) {
        await SubscriptionController.releaseClaim(transaction._id);
        return { status: 'no-plan' };
      }

      if (transaction.couponCode) {
        await Coupon.updateOne({ code: transaction.couponCode }, { $inc: { redemptionsCount: 1 } });
      }

      const subscription = await SubscriptionController.activateSubscriptionForUser(
        userId,
        plan,
        SubscriptionController.resolveTransactionCycle(transaction, plan),
        transaction.couponCode,
        {
          autoPayEnabled: false,
          mandateStatus: 'none',
          razorpayPaymentId: payment.paymentId
        }
      );

      transaction.subscriptionId = subscription._id as any;
      await transaction.save();

      await SubscriptionController.generateInvoice(userId, transaction, plan, subscription);

      await FCMService.sendPushNotification(
        userId,
        'Subscription Activated!',
        `Your subscription to ${plan.name} is now active. Enjoy premium features!`,
        'SubscriptionActivated' as any
      );

      return { status: 'fulfilled', subscription };
    } catch (err) {
      await SubscriptionController.releaseClaim(transaction._id);
      throw err;
    }
  }

  public static async activateSubscriptionForUser(
    userId: string,
    plan: any,
    cycle: 'monthly' | 'yearly',
    couponCode?: string,
    autoPayOptions?: {
      autoPayEnabled?: boolean;
      mandateStatus?: 'none' | 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'cancelled' | 'expired';
      razorpaySubscriptionId?: string;
      razorpayPaymentId?: string;
      recurringAmount?: number;
      nextBillingDate?: Date;
      mandateDetails?: any;
    }
  ): Promise<any> {
    // Disable any existing active, trialing, OR cancelled subscriptions to prevent overlap conflicts
    await UserSubscription.updateMany(
      { userId, status: { $in: ['active', 'trialing', 'cancelled'] } },
      { $set: { status: 'expired' } }
    );
    // Send Plan Change Email asynchronously
    const user = await mongoose.model('User').findById(userId);
    if (user && user.email) {
      EmailService.sendPlanChangeEmail(user.email, user.name || 'Mito_Reboot User', plan.name).catch(console.error);
    }

    const now = new Date();
    let endDate = new Date();
    
    if (cycle === 'monthly') {
      endDate.setDate(now.getDate() + 30);
    } else {
      endDate.setDate(now.getDate() + 365);
    }

    let trialEndDate: Date | undefined;
    if (plan.trialDays > 0) {
      trialEndDate = new Date();
      trialEndDate.setDate(now.getDate() + plan.trialDays);
    }

    const isAutoPay = autoPayOptions?.autoPayEnabled ?? false;
    const subscription = new UserSubscription({
      userId,
      planId: plan._id,
      billingCycle: cycle,
      status: 'active',
      startDate: now,
      endDate,
      cancelAtPeriodEnd: false,
      couponCode,
      autoPayEnabled: isAutoPay,
      mandateStatus: autoPayOptions?.mandateStatus || (isAutoPay ? 'active' : 'none'),
      razorpaySubscriptionId: autoPayOptions?.razorpaySubscriptionId,
      razorpayPaymentId: autoPayOptions?.razorpayPaymentId,
      recurringAmount: autoPayOptions?.recurringAmount,
      nextBillingDate: autoPayOptions?.nextBillingDate || endDate,
      mandateDetails: autoPayOptions?.mandateDetails,
      lastBillingDate: now,
      lastPaymentStatus: 'success'
    });

    await subscription.save();
    return subscription;
  }

  public static async generateInvoice(userId: string, transaction: any, plan: any, subscription?: any) {
    const user = await mongoose.model('User').findById(userId);
    const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.round(Math.random() * 899999 + 100000)}`;

    const total = transaction.amount;

    // Fetch dynamic GST
    const config = await PaymentGatewayConfig.findOne();
    const gstPercent = config ? config.gstPercentage : 18;

    const amountWithoutTax = parseFloat((total / (1 + gstPercent / 100)).toFixed(2));
    const tax = parseFloat((total - amountWithoutTax).toFixed(2));

    let subRecord = subscription;
    if (!subRecord && transaction.subscriptionId) {
      subRecord = await UserSubscription.findById(transaction.subscriptionId);
    }
    if (!subRecord) {
      subRecord = await UserSubscription.findOne({ userId }).sort({ createdAt: -1 });
    }

    const startDate = subRecord?.startDate || new Date();
    let endDate = subRecord?.endDate;
    if (!endDate) {
      const d = new Date(startDate);
      if (plan.durationInMonths) {
        d.setMonth(d.getMonth() + plan.durationInMonths);
      } else {
        d.setFullYear(d.getFullYear() + 1);
      }
      endDate = d;
    }

    const invoice = new Invoice({
      userId,
      transactionId: transaction._id,
      planId: plan._id,
      invoiceNumber,
      amount: amountWithoutTax,
      originalAmount: transaction.originalAmount || transaction.amount,
      discountAmount: transaction.discountAmount || 0,
      couponCode: transaction.couponCode,
      taxAmount: tax,
      totalAmount: total,
      billingName: user?.name || 'Mito_Reboot Patient',
      billingEmail: user?.email || 'patient@mitoreboot.com',
      subscriptionPeriodStart: startDate,
      subscriptionPeriodEnd: endDate,
      billingCycle: subRecord?.billingCycle || (plan.durationInMonths === 1 ? 'monthly' : 'yearly')
    });

    await invoice.save();

    // Trigger invoice email asynchronously with PDF attachment
    if (user && user.email) {
      const planName = plan.name || 'Subscription';
      SubscriptionController.generateInvoicePdfBuffer(invoice, planName)
        .then(pdfBuffer => {
          return EmailService.sendSubscriptionInvoiceEmail(
            user.email,
            user.name || 'Mito_Reboot Patient',
            planName,
            total,
            user.currency || 'INR',
            pdfBuffer,
            invoice.invoiceNumber,
            {
              startDate: invoice.subscriptionPeriodStart,
              endDate: invoice.subscriptionPeriodEnd,
              billingCycle: invoice.billingCycle
            }
          );
        })
        .catch(err => console.error('Error generating/sending attached invoice email:', err));
    }

    return invoice;
  }

  /**
   * Stream printable invoice PDF
   */
  public static async downloadInvoicePdf(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      const invoice = await Invoice.findById(id).populate('planId');
      if (!invoice) {
        return res.status(404).json({ message: 'Invoice not found.' });
      }

      // Allow owner or Admin access
      if (invoice.userId.toString() !== userId && req.user?.role !== 'SuperAdmin' && req.user?.role !== 'Admin') {
        return res.status(403).json({ message: 'Access denied.' });
      }

      const pdf = await SubscriptionController.renderInvoicePdfBuffer(invoice);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="Invoice-${invoice.invoiceNumber}.pdf"`);
      return res.send(pdf);

    } catch (error: any) {
      console.error('Invoice PDF download error:', error);
      // Only send JSON error if headers haven't been sent yet
      if (!res.headersSent) {
        return res.status(500).json({ message: error.message || 'Error generating invoice PDF.' });
      }
    }
  }

  /**
   * Draw a subscription invoice PDF (the same layout admins and patients download) and return it as a buffer.
   */
  public static async renderInvoicePdfBuffer(invoice: any): Promise<Buffer> {
    const plan: any = invoice.planId;
    const planName = plan ? plan.name : 'Subscription Plan';

    // Safe number formatter to prevent toFixed crashes
    const safeNum = (val: any, fallback: number = 0): number => {
      const n = Number(val);
      return isNaN(n) || val === null || val === undefined ? fallback : n;
    };
    const fmt = (val: any, fallback?: number): string => safeNum(val, fallback).toFixed(2);

    // Initialize PDFDocument and collect its output into a buffer
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    // --- PDF DRAWING ---
    // Logo / Title Header
    doc.fillColor('#0284C7').fontSize(24).font('Helvetica-Bold').text('Mito_Reboot', 50, 50);
    doc.fillColor('#64748B').fontSize(10).font('Helvetica-Bold').text('Preventive Lifestyle App', 50, 78);

    doc.fillColor('#1E293B').fontSize(20).font('Helvetica-Bold').text('INVOICE', 390, 50, { width: 160, align: 'right' });
    doc.fillColor('#64748B').fontSize(10).font('Helvetica').text(`Invoice #: ${invoice.invoiceNumber}`, 390, 75, { width: 160, align: 'right' });
    doc.text(`Date: ${formatPdfDate(invoice.createdAt || Date.now())}`, 390, 90, { width: 160, align: 'right' });

    // Resolve subscription period end if missing
    let subEnd = invoice.subscriptionPeriodEnd;
    let cycle = invoice.billingCycle;
    if (!subEnd) {
      const userSub = await UserSubscription.findOne({ userId: invoice.userId }).sort({ createdAt: -1 });
      if (userSub?.endDate) {
        subEnd = userSub.endDate;
        if (!cycle && userSub.billingCycle) cycle = userSub.billingCycle;
      } else {
        const d = new Date(invoice.subscriptionPeriodStart || invoice.createdAt || Date.now());
        d.setFullYear(d.getFullYear() + 1);
        subEnd = d;
      }
      invoice.subscriptionPeriodEnd = subEnd;
      if (!invoice.billingCycle) invoice.billingCycle = cycle || 'yearly';
      invoice.save().catch(() => {});
    }

    if (subEnd) {
      doc.text(`Valid Until: ${formatPdfDate(subEnd)}`, 390, 105, { width: 160, align: 'right' });
    }

    // Horizontal Line divider
    doc.moveTo(50, 125).lineTo(550, 125).strokeColor('#E2E8F0').lineWidth(1).stroke();

    // Resolve patient name & email if missing or generic
    let billingName = invoice.billingName;
    let billingEmail = invoice.billingEmail;
    if (!billingName || billingName === 'Mito_Reboot Patient' || billingName === 'Patient' || !billingEmail) {
      const u = await User.findById(invoice.userId);
      if (u) {
        billingName = u.name || (u.email ? u.email.split('@')[0] : '') || u.mobileNumber || 'Valued Patient';
        billingEmail = u.email || billingEmail || '--';
        invoice.billingName = billingName;
        invoice.billingEmail = billingEmail;
        invoice.save().catch(() => {});
      }
    }

    // Bill To details
    doc.fillColor('#1E293B').fontSize(11).font('Helvetica-Bold').text('Billed To:', 50, 138);
    doc.fillColor('#334155').fontSize(9.5).font('Helvetica').text(fitText(doc, billingName, 215), 50, 155, { width: 215, lineBreak: false });
    doc.text(fitText(doc, billingEmail, 215), 50, 169, { width: 215, lineBreak: false });

    // Issued By details (Registered Corporate Office)
    doc.fillColor('#1E293B').fontSize(11).font('Helvetica-Bold').text('Issued By:', 280, 138);
    doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text('MITOREBOOT PRIVATE LIMITED', 280, 155);
    doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text('No 11/7, Krishna Residency, Flat No B-1,', 280, 169);
    doc.text('Basavanagudi, Bangalore South,', 280, 180);
    doc.text('Bangalore- 560004, Karnataka', 280, 191);
    doc.text('Email: support@mitoreboot.in', 280, 202);
    const gstin = companyGstin();
    if (gstin) {
      doc.fillColor('#0F172A').font('Helvetica-Bold').text(`GSTIN: ${gstin}`, 280, 213);
    }

    // Table Header
    const tableTop = 230;
    doc.rect(50, tableTop, 500, 25).fill('#F8FAFC');
    doc.fillColor('#475569').fontSize(10).font('Helvetica-Bold').text('Description', 60, tableTop + 7);
    doc.text('Amount (INR)', 450, tableTop + 7, { width: 100, align: 'right' });

    // Table Row
    const rowTop = tableTop + 25;
    doc.fillColor('#1E293B').fontSize(10).font('Helvetica-Bold').text(fitText(doc, `Mito_Reboot Premium Subscription - ${planName}`, 375), 60, rowTop + 6, { width: 375, lineBreak: false });

    const startStr = invoice.subscriptionPeriodStart
      ? formatPdfDate(invoice.subscriptionPeriodStart)
      : formatPdfDate(invoice.createdAt || Date.now());
    const endStr = subEnd
      ? formatPdfDate(subEnd)
      : '';
    const cycleStr = (cycle === 'monthly' || invoice.billingCycle === 'monthly')
      ? 'Monthly (30 Days)'
      : 'Annual (1 Year)';

    doc.fillColor('#64748B').fontSize(8.5).font('Helvetica').text(`Subscription Period: ${startStr} to ${endStr} (${cycleStr})`, 60, rowTop + 20, { width: 375, lineBreak: false });

    doc.fillColor('#1E293B').fontSize(10).font('Helvetica').text(`Rs.${fmt(invoice.originalAmount, safeNum(invoice.totalAmount))}`, 450, rowTop + 8, { width: 100, align: 'right' });

    // Table Row underline
    doc.moveTo(50, rowTop + 36).lineTo(550, rowTop + 36).strokeColor('#F1F5F9').lineWidth(1).stroke();

    // Calculation breakdown
    const calcTop = rowTop + 48;
    doc.fillColor('#64748B').fontSize(10).text('Subtotal:', 350, calcTop);
    doc.fillColor('#1E293B').text(`Rs.${fmt(invoice.originalAmount, safeNum(invoice.totalAmount))}`, 450, calcTop, { width: 100, align: 'right' });

    const discountAmt = safeNum(invoice.discountAmount);
    if (discountAmt > 0) {
      doc.fillColor('#64748B').text(fitText(doc, `Discount (${invoice.couponCode || 'Promo'}):`, 98), 350, calcTop + 20, { width: 98, lineBreak: false });
      doc.fillColor('#EF4444').text(`-Rs.${fmt(invoice.discountAmount)}`, 450, calcTop + 20, { width: 100, align: 'right' });
    }

    const nextCalcTop = calcTop + (discountAmt > 0 ? 40 : 20);
    doc.fillColor('#64748B').text('Taxable Base Price:', 350, nextCalcTop);
    doc.fillColor('#1E293B').text(`Rs.${fmt(invoice.amount, safeNum(invoice.totalAmount))}`, 450, nextCalcTop, { width: 100, align: 'right' });

    // Dynamically calculate dynamic GST percent
    const invoiceAmount = safeNum(invoice.amount, 1);
    const invoiceTax = safeNum(invoice.taxAmount);
    const gstPercent = invoiceAmount > 0 ? Math.round((invoiceTax / invoiceAmount) * 100) : 18;
    doc.fillColor('#64748B').text(`GST (${gstPercent}%):`, 350, nextCalcTop + 20);
    doc.fillColor('#1E293B').text(`Rs.${fmt(invoice.taxAmount)}`, 450, nextCalcTop + 20, { width: 100, align: 'right' });

    // Divider line
    doc.moveTo(350, nextCalcTop + 38).lineTo(550, nextCalcTop + 38).strokeColor('#E2E8F0').stroke();

    // Total Paid
    doc.fillColor('#1E293B').fontSize(12).font('Helvetica-Bold').text('Total Paid:', 350, nextCalcTop + 45);
    doc.fillColor('#0284C7').fontSize(14).text(`Rs.${fmt(invoice.totalAmount)}`, 450, nextCalcTop + 44, { width: 100, align: 'right' });

    // Footer notice
    doc.fillColor('#94A3B8').fontSize(8.5).font('Helvetica').text('This is a computer generated invoice and does not require a physical signature.', 50, 480, { align: 'center', width: 500 });
    doc.text(`MITOREBOOT PRIVATE LIMITED • Preventive Lifestyle App${gstin ? ` • GSTIN: ${gstin}` : ''}`, 50, 495, { align: 'center', width: 500 });
    doc.text('No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore- 560004, Karnataka', 50, 507, { align: 'center', width: 500 });

    // End document
    doc.end();
    return done;
  }

  private static async generateInvoicePdfBuffer(invoice: any, planName: string): Promise<Buffer> {
    // Resolve subscription period end if missing
    let subEnd = invoice.subscriptionPeriodEnd;
    let cycle = invoice.billingCycle;
    if (!subEnd) {
      const userSub = await UserSubscription.findOne({ userId: invoice.userId }).sort({ createdAt: -1 });
      if (userSub?.endDate) {
        subEnd = userSub.endDate;
        if (!cycle && userSub.billingCycle) cycle = userSub.billingCycle;
      } else {
        const d = new Date(invoice.subscriptionPeriodStart || invoice.createdAt || Date.now());
        d.setFullYear(d.getFullYear() + 1);
        subEnd = d;
      }
      invoice.subscriptionPeriodEnd = subEnd;
      if (!invoice.billingCycle) invoice.billingCycle = cycle || 'yearly';
      invoice.save().catch(() => {});
    }

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const safeNum = (val: any, fallback: number = 0): number => {
        const n = Number(val);
        return isNaN(n) || val === null || val === undefined ? fallback : n;
      };
      const fmt = (val: any, fallback?: number): string => safeNum(val, fallback).toFixed(2);

      // Logo / Title Header
      doc.fillColor('#0284C7').fontSize(24).font('Helvetica-Bold').text('Mito_Reboot', 50, 50);
      doc.fillColor('#64748B').fontSize(10).font('Helvetica-Bold').text('Preventive Lifestyle App', 50, 78);

      doc.fillColor('#1E293B').fontSize(20).font('Helvetica-Bold').text('INVOICE', 400, 50, { width: 150, align: 'right' });
      doc.fillColor('#64748B').fontSize(10).font('Helvetica').text(`Invoice #: ${invoice.invoiceNumber}`, 400, 75, { width: 150, align: 'right' });
      doc.text(`Date: ${formatPdfDate(invoice.createdAt || Date.now())}`, 400, 90, { width: 150, align: 'right' });
      if (subEnd) {
        doc.text(`Valid Until: ${formatPdfDate(subEnd)}`, 400, 105, { width: 150, align: 'right' });
      }

      // Horizontal Line divider
      doc.moveTo(50, 125).lineTo(550, 125).strokeColor('#E2E8F0').lineWidth(1).stroke();

      // Bill To details
      doc.fillColor('#1E293B').fontSize(11).font('Helvetica-Bold').text('Billed To:', 50, 138);
      doc.fillColor('#334155').fontSize(9.5).font('Helvetica').text(invoice.billingName, 50, 155);
      doc.text(invoice.billingEmail, 50, 169);

      // Issued By details (Registered Corporate Office)
      doc.fillColor('#1E293B').fontSize(11).font('Helvetica-Bold').text('Issued By:', 280, 138);
      doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text('MITOREBOOT PRIVATE LIMITED', 280, 155);
      doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text('No 11/7, Krishna Residency, Flat No B-1,', 280, 169);
      doc.text('Basavanagudi, Bangalore South,', 280, 180);
      doc.text('Bangalore- 560004, Karnataka', 280, 191);
      doc.text('Email: support@mitoreboot.in', 280, 202);
      const gstin = companyGstin();
      if (gstin) {
        doc.fillColor('#0F172A').font('Helvetica-Bold').text(`GSTIN: ${gstin}`, 280, 213);
      }

      // Table Header
      const tableTop = 230;
      doc.rect(50, tableTop, 500, 25).fill('#F8FAFC');
      doc.fillColor('#475569').fontSize(10).font('Helvetica-Bold').text('Description', 60, tableTop + 7);
      doc.text('Amount (INR)', 450, tableTop + 7, { width: 100, align: 'right' });

      // Table Row
      const rowTop = tableTop + 25;
      doc.fillColor('#1E293B').fontSize(10).font('Helvetica-Bold').text(`Mito_Reboot Premium Subscription - ${planName}`, 60, rowTop + 6);

      const startStr = invoice.subscriptionPeriodStart
        ? formatPdfDate(invoice.subscriptionPeriodStart)
        : formatPdfDate(invoice.createdAt || Date.now());
      const endStr = subEnd
        ? formatPdfDate(subEnd)
        : '';
      const cycleStr = (cycle === 'monthly' || invoice.billingCycle === 'monthly')
        ? 'Monthly (30 Days)'
        : 'Annual (1 Year)';

      doc.fillColor('#64748B').fontSize(8.5).font('Helvetica').text(`Subscription Period: ${startStr} to ${endStr} (${cycleStr})`, 60, rowTop + 20);

      doc.fillColor('#1E293B').fontSize(10).font('Helvetica').text(`Rs.${fmt(invoice.originalAmount, safeNum(invoice.totalAmount))}`, 450, rowTop + 8, { width: 100, align: 'right' });

      // Table Row underline
      doc.moveTo(50, rowTop + 36).lineTo(550, rowTop + 36).strokeColor('#F1F5F9').lineWidth(1).stroke();

      // Calculation breakdown
      const calcTop = rowTop + 48;
      doc.fillColor('#64748B').fontSize(10).text('Subtotal:', 350, calcTop);
      doc.fillColor('#1E293B').text(`Rs.${fmt(invoice.originalAmount, safeNum(invoice.totalAmount))}`, 450, calcTop, { width: 100, align: 'right' });

      const discountAmt = safeNum(invoice.discountAmount);
      if (discountAmt > 0) {
        doc.fillColor('#64748B').text(`Discount (${invoice.couponCode || 'Promo'}):`, 350, calcTop + 20);
        doc.fillColor('#EF4444').text(`-Rs.${fmt(invoice.discountAmount)}`, 450, calcTop + 20, { width: 100, align: 'right' });
      }

      const nextCalcTop = calcTop + (discountAmt > 0 ? 40 : 20);
      doc.fillColor('#64748B').text('Taxable Base Price:', 350, nextCalcTop);
      doc.fillColor('#1E293B').text(`Rs.${fmt(invoice.amount, safeNum(invoice.totalAmount))}`, 450, nextCalcTop, { width: 100, align: 'right' });

      // Dynamically calculate dynamic GST percent
      const invoiceAmount = safeNum(invoice.amount, 1);
      const invoiceTax = safeNum(invoice.taxAmount);
      const gstPercent = invoiceAmount > 0 ? Math.round((invoiceTax / invoiceAmount) * 100) : 18;
      doc.fillColor('#64748B').text(`GST (${gstPercent}%):`, 350, nextCalcTop + 20);
      doc.fillColor('#1E293B').text(`Rs.${fmt(invoice.taxAmount)}`, 450, nextCalcTop + 20, { width: 100, align: 'right' });

      // Divider line
      doc.moveTo(350, nextCalcTop + 38).lineTo(550, nextCalcTop + 38).strokeColor('#E2E8F0').stroke();

      // Total Paid
      doc.fillColor('#1E293B').fontSize(12).font('Helvetica-Bold').text('Total Paid:', 350, nextCalcTop + 45);
      doc.fillColor('#0284C7').fontSize(14).text(`Rs.${fmt(invoice.totalAmount)}`, 450, nextCalcTop + 44, { width: 100, align: 'right' });

      // Footer notice
      doc.fillColor('#94A3B8').fontSize(8.5).font('Helvetica').text('This is a computer generated invoice and does not require a physical signature.', 50, 480, { align: 'center', width: 500 });
      doc.text(`MITOREBOOT PRIVATE LIMITED • Preventive Lifestyle App${gstin ? ` • GSTIN: ${gstin}` : ''}`, 50, 495, { align: 'center', width: 500 });
      doc.text('No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore- 560004, Karnataka', 50, 507, { align: 'center', width: 500 });

      doc.end();
    });
  }
}
