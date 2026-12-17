export type AuthErrorKind =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'user_not_found'
  | 'user_already_exists'
  | 'rate_limited'
  | 'unknown';

export interface ClassifiedAuthError {
  kind: AuthErrorKind;
  message: string;
  canResendConfirmation: boolean;
}

export function classifyAuthError(error: unknown): ClassifiedAuthError {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    message?: string;
    code?: string;
  };
  const code = String(errObj.code || '').toLowerCase();
  const rawMessage = String(errObj.message || '');
  const lower = rawMessage.toLowerCase();

  if (
    code === 'email_not_confirmed' ||
    lower.includes('email not confirmed')
  ) {
    return {
      kind: 'email_not_confirmed',
      message:
        'Please confirm your email address before signing in. Check your inbox or spam folder, or resend the confirmation email below.',
      canResendConfirmation: true,
    };
  }

  if (
    code === 'invalid_credentials' ||
    lower.includes('invalid login credentials') ||
    lower.includes('invalid_credentials')
  ) {
    return {
      kind: 'invalid_credentials',
      message:
        'The email or password you entered is incorrect. Please check your credentials or sign up for a new account.',
      canResendConfirmation: false,
    };
  }

  if (code === 'user_not_found' || lower.includes('user not found')) {
    return {
      kind: 'user_not_found',
      message:
        'No account found with this email address. Please check your email or sign up.',
      canResendConfirmation: false,
    };
  }

  if (
    code === 'user_already_exists' ||
    lower.includes('user already registered')
  ) {
    return {
      kind: 'user_already_exists',
      message:
        'An account with this email already exists. Please sign in instead.',
      canResendConfirmation: false,
    };
  }

  if (code === 'over_email_send_rate_limit' || lower.includes('rate limit')) {
    return {
      kind: 'rate_limited',
      message:
        'Too many email requests. Please wait a minute before trying again.',
      canResendConfirmation: false,
    };
  }

  return {
    kind: 'unknown',
    message:
      rawMessage || 'Authentication failed. Please check your details and try again.',
    canResendConfirmation: false,
  };
}
