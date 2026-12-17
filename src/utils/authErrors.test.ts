import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyAuthError } from './authErrors.ts';

test('classifyAuthError identifies invalid login credentials cleanly', () => {
  const res = classifyAuthError({
    code: 'invalid_credentials',
    message: 'Invalid login credentials',
  });
  assert.equal(res.kind, 'invalid_credentials');
  assert.equal(res.canResendConfirmation, false);
});

test('classifyAuthError identifies unconfirmed email and enables confirmation resend', () => {
  const res = classifyAuthError({
    message: 'Email not confirmed',
  });
  assert.equal(res.kind, 'email_not_confirmed');
  assert.equal(res.canResendConfirmation, true);
});

test('classifyAuthError handles user_already_exists and unknown fallbacks', () => {
  assert.equal(
    classifyAuthError({ message: 'User already registered' }).kind,
    'user_already_exists'
  );
  assert.equal(
    classifyAuthError({ message: 'Network timeout' }).message,
    'Network timeout'
  );
});
