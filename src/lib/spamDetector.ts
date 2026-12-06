export interface SentRecord {
  text: string;
  ts: number;
}

export interface SpamCheckResult {
  allowed: boolean;
  reason?: string;
  cooldownMs?: number;
}

export function checkSpam(
  rawContent: string,
  recentHistory: SentRecord[],
  isExempt: boolean
): SpamCheckResult {
  if (isExempt) {
    return { allowed: true };
  }

  const text = rawContent.trim();
  const now = Date.now();

  // 1. Repeated character flood (10+ identical characters in a row)
  if (/(.)\1{9,}/.test(text)) {
    return {
      allowed: false,
      reason: 'Spam detected: avoid repeating the same character excessively.',
      cooldownMs: 5000,
    };
  }

  // 2. All-caps flood (20+ letters with >85% uppercase)
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 20) {
    const upperCount = (letters.match(/[A-Z]/g) || []).length;
    if (upperCount / letters.length > 0.85) {
      return {
        allowed: false,
        reason: 'Spam detected: please avoid excessive all-caps messages.',
        cooldownMs: 5000,
      };
    }
  }

  // 3. Burst rate limit (5+ messages in 6 seconds)
  const recentBurst = recentHistory.filter((item) => now - item.ts < 6000);
  if (recentBurst.length >= 5) {
    return {
      allowed: false,
      reason: 'Spam detected: slow down! You are sending messages too quickly.',
      cooldownMs: 10000,
    };
  }

  // 4. Duplicate message spam (same message 2+ times in 25 seconds)
  const normalized = text.toLowerCase();
  const duplicateCount = recentHistory.filter(
    (item) => now - item.ts < 25000 && item.text.toLowerCase() === normalized
  ).length;
  if (duplicateCount >= 2) {
    return {
      allowed: false,
      reason: 'Spam detected: please do not repeat the same message.',
      cooldownMs: 8000,
    };
  }

  return { allowed: true };
}
