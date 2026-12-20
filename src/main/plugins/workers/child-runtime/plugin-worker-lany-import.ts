// No `node:module` import here: `lany plugin test` loads this on Node 20.6, which has no registerHooks.

export const isLanySpecifier = (specifier: string): boolean =>
  specifier === 'lany' || specifier.startsWith('lany/')

/** Why a worker cannot import `lany` at run time; `lany plugin test` says the same. */
export function pluginWorkerLanyImportMessage(specifier: string): string {
  return `cannot import "${specifier}" at run time: it only provides types. Write \`import type { LanyWorkerApi } from 'lany/worker'\` and use the \`lany\` object passed to activate(lany).`
}
