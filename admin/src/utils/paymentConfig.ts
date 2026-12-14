// Helpers for the global config document served by GET/PUT /admin/payments/config.
// The API returns Razorpay secrets masked (e.g. "••••abcd"); they must never be sent back as if they were
// real secrets. Sending an empty string tells the backend to keep the stored secret.

const SECRET_FIELDS = ['razorpayKeySecret', 'razorpayWebhookSecret'] as const;

// Gateway fields only SuperAdmin/Admin may change (backend returns 403 if an Editor sends changed values)
// (askMitoQuestionFee is a price and is Admin-only too.)
export const RAZORPAY_RESTRICTED_FIELDS = ['razorpayKeyId', 'razorpayKeySecret', 'razorpayWebhookSecret', 'isSandbox', 'enablePayments', 'askMitoQuestionFee', 'gstPercentage', 'shopShippingFee', 'shopDiscountPercentage'] as const;

export const isMaskedSecret = (value: unknown): boolean =>
  typeof value === 'string' && /[•*]/.test(value);

/**
 * Build the PUT body. Masked/unchanged secrets become '' (backend keeps the stored secret).
 * When `lockedFrom` is given (Editor role), the restricted Razorpay fields are reset to the values
 * originally loaded from the API so they are sent unchanged.
 */
export const toPaymentConfigPayload = (config: any, lockedFrom?: any) => {
  if (!config || typeof config !== 'object') return config;
  const payload: any = { ...config };
  if (lockedFrom && typeof lockedFrom === 'object') {
    for (const field of RAZORPAY_RESTRICTED_FIELDS) {
      if (field in lockedFrom) payload[field] = lockedFrom[field];
      else delete payload[field];
    }
  }
  for (const field of SECRET_FIELDS) {
    if (field in payload && (payload[field] == null || isMaskedSecret(payload[field]))) {
      payload[field] = '';
    }
  }
  delete payload.hasRazorpayKeySecret;
  delete payload.hasRazorpayWebhookSecret;
  return payload;
};

export const canManageSensitiveActions = (role?: string | null): boolean =>
  role === 'SuperAdmin' || role === 'Admin';
