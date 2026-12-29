// The server log must explain a failure without quoting it: messages and bodies of SDK, SQL and network
// errors can contain learner code, tokens or addresses. Only names, codes and our own snake_case words are written.
const name = value => typeof value === 'string' && /^[A-Z][A-Za-z]{2,39}$/.test(value) ? value : undefined
const code = value => typeof value === 'string' && /^[A-Z0-9][A-Z0-9_]{1,39}$/.test(value) ? value : undefined
const word = value => typeof value === 'string' && /^[a-z]+(_[a-z]+)+$/.test(value) && value.length <= 60 ? value : undefined
const status = value => Number.isInteger(value) && value >= 100 && value <= 599 ? value : undefined

/** @param {any} error */
export function cause(error) {
  const chain = []
  for (let current = error; current && typeof current === 'object' && chain.length < 3; current = current.cause) {
    chain.push({ name: name(current.name), code: code(current.code), status: status(current.response?.status), reason: word(current.message) })
  }
  return chain.length ? { cause: chain } : {}
}

/** One JSON line; undefined fields disappear. @param {Record<string, unknown>} fields */
export const writeLog = fields => console.log(JSON.stringify(fields))
