const otpQueues = new Map();

export const serializeOtpRequest = async (email, purpose, run) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const queueKey = `${normalizedEmail}:${purpose}`;

  const previous = otpQueues.get(queueKey) || Promise.resolve();

  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });

  otpQueues.set(queueKey, current);

  await previous;
  try {
    return await run();
  } finally {
    release();

    if (otpQueues.get(queueKey) === current) {
      otpQueues.delete(queueKey);
    }
  }
};