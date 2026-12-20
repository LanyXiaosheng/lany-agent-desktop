// @protected-copy scope=file
import type { Translate } from '@/i18n/use-translate'
import { HOST_COPY } from '../../../../shared/host-copy/host-copy'

/** A Lany Agent account sign-in failure in the UI language; null for any other code or a
 *  message missing its parameters, so the caller shows the host's English. */
export function lanyAccountRefusalText(
  code: string,
  t: Translate,
  params?: Record<string, string>
): string | null {
  switch (code) {
    case 'lanyAccountCertificateFailed':
      return typeof params?.code === 'string'
        ? t('hostCopy.lanyAccountCertificateFailed', HOST_COPY.lanyAccountCertificateFailed, {
            code: params.code
          })
        : null
    case 'lanyAccountOrgPolicyInvalid':
      return typeof params?.error === 'string'
        ? t('hostCopy.lanyAccountOrgPolicyInvalid', HOST_COPY.lanyAccountOrgPolicyInvalid, {
            error: params.error
          })
        : null
    case 'lanyAccountOrgNotApproved':
      return t('hostCopy.lanyAccountOrgNotApproved', HOST_COPY.lanyAccountOrgNotApproved)
    default:
      return null
  }
}
