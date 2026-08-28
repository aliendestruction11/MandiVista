/**
 * Short-lived in-memory holder for the current OTP challenge.
 *
 * The development `dev_code` must never travel through the navigation URL, so it
 * is kept in module state that lives only for the current app session.
 */

type OtpSession = {
  mobile: string;
  maskedMobile: string;
  resendAfter: number;
  devCode?: string;
};

let current: OtpSession | null = null;

export function setOtpSession(session: OtpSession) {
  current = session;
}

export function getOtpSession(mobile: string): OtpSession | null {
  if (!current || current.mobile !== mobile) return null;
  return current;
}

export function clearOtpSession() {
  current = null;
}
