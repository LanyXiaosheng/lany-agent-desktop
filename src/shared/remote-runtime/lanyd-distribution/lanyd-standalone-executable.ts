/** Standalone compiled `lanyd` executable names used by zero-Node distribution slots. */
export const ORCAD_STANDALONE_POSIX_EXECUTABLE = 'lanyd'
export const ORCAD_STANDALONE_WINDOWS_EXECUTABLE = 'lanyd.exe'

export function orcadStandaloneExecutable(target: string): string {
  return target === 'win32' || target.startsWith('win32-')
    ? ORCAD_STANDALONE_WINDOWS_EXECUTABLE
    : ORCAD_STANDALONE_POSIX_EXECUTABLE
}
