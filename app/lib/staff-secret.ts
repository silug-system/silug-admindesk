export function createStaffSecret() {
  let value = '', generation = 0
  return { begin() { return generation }, reveal(secret: string, ticket = generation) { if (ticket !== generation) return false; value = secret; return true }, read() { return value }, clear() { value = ''; generation++ } }
}
