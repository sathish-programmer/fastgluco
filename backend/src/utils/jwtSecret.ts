// Single source of the JWT signing secrets.
// In production the secrets MUST come from the environment: a hard-coded fallback would let
// anyone who has read the source forge tokens. In development the old literals are kept so
// local setups without a .env keep working (and tokens signed locally keep verifying).
const DEV_FALLBACK_JWT_SECRET = 'fallback_secret_key_12345!';
const DEV_FALLBACK_JWT_REFRESH_SECRET = 'fallback_refresh_secret_key_67890!';

const isProduction = () => process.env.NODE_ENV === 'production';

export const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (isProduction()) {
    throw new Error('JWT_SECRET must be set in production');
  }
  return DEV_FALLBACK_JWT_SECRET;
};

export const getJwtRefreshSecret = (): string => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (secret) return secret;
  if (isProduction()) {
    throw new Error('JWT_REFRESH_SECRET must be set in production');
  }
  return DEV_FALLBACK_JWT_REFRESH_SECRET;
};
