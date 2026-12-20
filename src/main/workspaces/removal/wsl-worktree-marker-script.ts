import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import type { RemoveLocalWorktreeMarkerOptions } from './local-worktree-filesystem'

const PARSE_LANY_GITDIR_LINE = [
  'lany_line=$(LC_ALL=C head -n 1 ./.git)',
  'lany_line="${lany_line%"${lany_line##*[![:space:]]}"}"',
  'case "$lany_line" in [Gg][Ii][Tt][Dd][Ii][Rr]:*) lany_gitdir=${lany_line#*:}; lany_gitdir="${lany_gitdir#"${lany_gitdir%%[![:space:]]*}"}" ;; *) lany_gitdir="" ;; esac'
].join(' && ')

const VERIFY_MARKER_BATCH_AND_RM = quotePosixShell(
  [
    'lany_t=$1; lany_rm=$2; lany_mid=$3; lany_sgd=$4; shift 4;',
    '[ "$(LC_ALL=C stat -c \'%F#%d:%i\' -- "$lany_t" 2>/dev/null)" = "$lany_rm" ] || exit 4;',
    '[ "$(LC_ALL=C stat -c \'%F#%d:%i\' -- . 2>/dev/null)" = "$lany_rm" ] || exit 4;',
    "if lany_m=$(LC_ALL=C stat -c '%F#%d:%i' -- ./.git 2>&1); then",
    "case \"$lany_m\" in 'regular file#'*|'regular empty file#'*) ;; *) exit 4 ;; esac;",
    '[ "${lany_m#*#}" = "$lany_mid" ] || exit 4;',
    'lany_line=$(LC_ALL=C head -n 1 ./.git) || exit 4;',
    'lany_line="${lany_line%"${lany_line##*[![:space:]]}"}";',
    'case "$lany_line" in [Gg][Ii][Tt][Dd][Ii][Rr]:*) lany_gd=${lany_line#*:}; lany_gd="${lany_gd#"${lany_gd%%[![:space:]]*}"}" ;; *) lany_gd="" ;; esac;',
    '[ "$lany_gd" = "$lany_sgd" ] || exit 4;',
    'LC_ALL=C exec rm -rf -- "$@";',
    "else case \"$lany_m\" in *': No such file or directory'|*': Not a directory') exit 0 ;; *) printf '%s\\n' \"$lany_m\" >&2; exit 1 ;; esac; fi"
  ].join(' ')
)

const VERIFY_MARKERLESS_BATCH_AND_RM = quotePosixShell(
  [
    'lany_t=$1; lany_rm=$2; shift 2;',
    '[ "$(LC_ALL=C stat -c \'%F#%d:%i\' -- "$lany_t" 2>/dev/null)" = "$lany_rm" ] || exit 4;',
    '[ "$(LC_ALL=C stat -c \'%F#%d:%i\' -- . 2>/dev/null)" = "$lany_rm" ] || exit 4;',
    "if LC_ALL=C stat -c '%F' -- ./.git >/dev/null 2>&1; then exit 4; fi;",
    'LC_ALL=C exec rm -rf -- "$@"'
  ].join(' ')
)

// Pin the sweep to a subshell cwd verified against lany_root_meta, re-verify before each rm batch, and exit the subshell before rmdir (#16463).
export function buildWslMarkerLastScript(
  target: string,
  {
    expectedMarker,
    forbidAnyMarker = false,
    expectedRoot,
    requireMarker = false
  }: RemoveLocalWorktreeMarkerOptions
): string {
  const expectedClause = forbidAnyMarker
    ? ' || true'
    : expectedMarker !== undefined
      ? ` || [ "$lany_gitdir#$lany_marker_ino" != ${quotePosixShell(expectedMarker)} ]`
      : ''
  const expectedRootClause =
    expectedRoot !== undefined
      ? `if [ "\${lany_root_meta#*#}" != ${quotePosixShell(expectedRoot)} ]; then exit 4; fi;`
      : ''
  const markerlessBranch = requireMarker
    ? "if LC_ALL=C stat -c '%F' -- ./.git >/dev/null 2>&1; then exit 4; fi;"
    : [
        "if LC_ALL=C stat -c '%F' -- ./.git >/dev/null 2>&1; then exit 4; fi &&",
        `lany_find_status=0; LC_ALL=C find -P . -mindepth 1 -maxdepth 1 ! -name .git -exec sh -c ${VERIFY_MARKERLESS_BATCH_AND_RM} sh "$lany_target" "$lany_root_meta" {} + || lany_find_status=$?;`,
        'lany_cur_root=$(LC_ALL=C stat -c \'%F#%d:%i\' -- "$lany_target") || exit $? &&',
        'case "$lany_cur_root" in \'directory#\'*) ;; *) echo "Refusing to delete non-directory worktree path" >&2; exit 3 ;; esac &&',
        'if [ "$lany_cur_root" != "$lany_root_meta" ]; then exit 4; fi &&',
        "if lany_after=$(LC_ALL=C stat -c '%F' -- ./.git 2>&1); then exit 4;",
        'else case "$lany_after" in *\': No such file or directory\'|*\': Not a directory\') if [ "$lany_find_status" -ne 0 ]; then exit "$lany_find_status"; fi ;; *) printf \'%s\\n\' "$lany_after" >&2; exit 1 ;; esac; fi;'
      ].join(' ')
  return [
    `lany_target=${target};`,
    'lany_root_meta=$(LC_ALL=C stat -c \'%F#%d:%i\' -- "$lany_target") || exit $?;',
    'case "$lany_root_meta" in \'directory#\'*) ;; *) echo "Refusing to delete non-directory worktree path" >&2; exit 3 ;; esac;',
    expectedRootClause,
    '( cd -P -- "$lany_target" || exit $?;',
    "lany_pwd_meta=$(LC_ALL=C stat -c '%F#%d:%i' -- .) || exit $?;",
    'if [ "$lany_pwd_meta" != "$lany_root_meta" ]; then exit 4; fi;',
    "if lany_meta=$(LC_ALL=C stat -c '%F#%d:%i#%i' -- ./.git 2>&1); then lany_has_git=1;",
    "else case \"$lany_meta\" in *': No such file or directory'|*': Not a directory') lany_has_git=0 ;; *) printf '%s\\n' \"$lany_meta\" >&2; exit 1 ;; esac; fi;",
    'if [ "$lany_has_git" = 1 ]; then',
    "case \"$lany_meta\" in 'regular file#'*|'regular empty file#'*) ;; *) exit 4 ;; esac &&",
    'lany_rest=${lany_meta#*#} && lany_marker_id=${lany_rest%#*} && lany_marker_ino=${lany_rest#*#} &&',
    `${PARSE_LANY_GITDIR_LINE} &&`,
    `if [ -z "$lany_gitdir" ]${expectedClause}; then exit 4; fi &&`,
    'lany_saved_gitdir=$lany_gitdir &&',
    `lany_find_status=0; if [ -n "$(LC_ALL=C find -P . -mindepth 1 -maxdepth 1 -name .git -print)" ]; then LC_ALL=C find -P . -mindepth 1 -maxdepth 1 ! -name .git -exec sh -c ${VERIFY_MARKER_BATCH_AND_RM} sh "$lany_target" "$lany_root_meta" "$lany_marker_id" "$lany_saved_gitdir" {} + || lany_find_status=$?; else LC_ALL=C find -P . -mindepth 1 -maxdepth 1 \\( ! -iname .git -o ! -samefile ./.git \\) -exec sh -c ${VERIFY_MARKER_BATCH_AND_RM} sh "$lany_target" "$lany_root_meta" "$lany_marker_id" "$lany_saved_gitdir" {} + || lany_find_status=$?; fi;`,
    'lany_cur_root=$(LC_ALL=C stat -c \'%F#%d:%i\' -- "$lany_target") || exit $? &&',
    'case "$lany_cur_root" in \'directory#\'*) ;; *) echo "Refusing to delete non-directory worktree path" >&2; exit 3 ;; esac &&',
    'if [ "$lany_cur_root" != "$lany_root_meta" ]; then exit 4; fi &&',
    "if lany_after=$(LC_ALL=C stat -c '%F#%d:%i' -- ./.git 2>&1); then",
    "case \"$lany_after\" in 'regular file#'*|'regular empty file#'*) ;; *) exit 4 ;; esac &&",
    'if [ "${lany_after#*#}" != "$lany_marker_id" ]; then exit 4; fi &&',
    `${PARSE_LANY_GITDIR_LINE} &&`,
    'if [ "$lany_gitdir" != "$lany_saved_gitdir" ]; then exit 4; fi &&',
    'if [ "$lany_find_status" -ne 0 ]; then exit "$lany_find_status"; fi &&',
    'LC_ALL=C rm -f -- ./.git;',
    'else case "$lany_after" in *\': No such file or directory\'|*\': Not a directory\') if [ "$lany_find_status" -ne 0 ]; then exit "$lany_find_status"; fi ;; *) printf \'%s\\n\' "$lany_after" >&2; exit 1 ;; esac; fi;',
    'else',
    markerlessBranch,
    'fi ) || exit $?;',
    'lany_cur_root=$(LC_ALL=C stat -c \'%F#%d:%i\' -- "$lany_target") || exit $?;',
    'case "$lany_cur_root" in \'directory#\'*) ;; *) echo "Refusing to delete non-directory worktree path" >&2; exit 3 ;; esac;',
    'if [ "$lany_cur_root" != "$lany_root_meta" ]; then exit 4; fi;',
    'if ! LC_ALL=C rmdir -- "$lany_target"; then',
    'if LC_ALL=C stat -c \'%F\' -- "$lany_target/.git" >/dev/null 2>&1; then exit 4; fi;',
    'lany_after_root=$(LC_ALL=C stat -c \'%F#%d:%i\' -- "$lany_target" 2>/dev/null || true);',
    'if [ -n "$lany_after_root" ] && [ "$lany_after_root" != "$lany_root_meta" ]; then exit 4; fi;',
    'if [ -n "$(LC_ALL=C ls -A -- "$lany_target" 2>/dev/null)" ]; then exit 5; fi;',
    'exit 1;',
    'fi'
  ]
    .filter(Boolean)
    .join(' ')
}
