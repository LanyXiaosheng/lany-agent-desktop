/** Standalone compiled `lanyd` executable names used by zero-Node distribution slots. */
export const LANYD_STANDALONE_POSIX_EXECUTABLE = 'lanyd'
export const LANYD_STANDALONE_WINDOWS_EXECUTABLE = 'lanyd.exe'

export function lanydStandaloneExecutable(target: string): string {
  return target === 'win32' || target.startsWith('win32-')
    ? LANYD_STANDALONE_WINDOWS_EXECUTABLE
    : LANYD_STANDALONE_POSIX_EXECUTABLE
}
