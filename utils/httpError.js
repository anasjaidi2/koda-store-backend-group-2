// بيعمل error بـ status و code، و error.middleware بيحوّله لـ { error: { code, message } }
export const httpError = (status, code, message) =>
  Object.assign(new Error(message), { status, code });