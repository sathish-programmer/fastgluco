/** Fields a user may ask to change through an admin-approved profile edit. */
export const PROFILE_EDIT_FIELDS = [
  'name',
  'email',
  'mobileNumber',
  'gender',
  'age',
  'height',
  'weight',
  'activityLevel',
  'goal',
  'addressLine1',
  'addressCity',
  'addressState',
  'addressPinCode'
] as const;

/** Keep only allowed, non-object values (anything else, e.g. role or tokens, is dropped). */
export const pickProfileEdits = (input: any): Record<string, any> => {
  const out: Record<string, any> = {};
  if (!input || typeof input !== 'object') return out;
  for (const key of PROFILE_EDIT_FIELDS) {
    const value = input[key];
    if (value === undefined || value === null) continue;
    if (typeof value === 'object') continue;
    out[key] = value;
  }
  return out;
};
