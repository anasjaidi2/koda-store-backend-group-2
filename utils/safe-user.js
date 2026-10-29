// Explicit response fields also keep future OTP/reset/session fields private.
export default function safeUser(user) {
  const source = user.toObject();
  const fields = ['_id', 'username', 'email', 'phone', 'avatar', 'role', 'isVerified', 'addresses', 'createdAt', 'updatedAt'];
  const result = Object.fromEntries(fields.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
  result.id = String(source._id);
  return result;
}
