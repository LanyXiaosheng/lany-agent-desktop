import { ActionSheetModal } from '../../components/sheets/ActionSheetModal'
import { ConfirmModal } from '../../components/sheets/ConfirmModal'
import { getHostListActionSheetActions } from '../../host-list-action-sheet-actions'
import type { HostProfile } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { mobileConnectionPathLabel } from '../../transport/connection/mobile-connection-path-label'
import { resolveHomeHostConnectionState } from '../../transport/hosts/home-host-auto-connect'
import { hostEndpointLabel } from '../../transport/hosts/host-endpoint-label'
import type { MobileHomeData } from '../use-mobile-home-data'

export function AlmaHomeHostModals({
  data,
  actionTarget,
  confirmRemove,
  onCloseActionTarget,
  onReconnectHost,
  onDisconnectHost,
  onEditHost,
  onRequestRemoveHost,
  onConfirmRemove,
  onCancelRemove
}: {
  data: MobileHomeData
  actionTarget: HostProfile | null
  confirmRemove: { id: string; name: string } | null
  onCloseActionTarget: () => void
  onReconnectHost: (hostId: string) => void
  onDisconnectHost: (hostId: string) => void
  onEditHost: (hostId: string) => void
  onRequestRemoveHost: (host: HostProfile) => void
  onConfirmRemove: () => void
  onCancelRemove: () => void
}) {
  const t = useMobileTranslation()
  const path = actionTarget ? data.hostConnections[actionTarget.id]?.path : undefined
  const connected = actionTarget != null && data.hostStates[actionTarget.id] === 'connected'

  const message = actionTarget
    ? [
        [
          connected && path ? mobileConnectionPathLabel(path, t) : null,
          hostEndpointLabel(actionTarget.endpoint, t)
        ]
          .filter(Boolean)
          .join(' · '),
        actionTarget.relay
          ? null
          : t(
              'home.screen.sameNetworkOnly',
              'Connects on the same Wi-Fi or Tailscale. To connect from anywhere, sign in to Lany Agent on your computer and pair again.'
            )
      ]
        .filter(Boolean)
        .join('\n')
    : undefined

  const actions = getHostListActionSheetActions({
    host: actionTarget,
    state: actionTarget
      ? resolveHomeHostConnectionState(
          actionTarget.id,
          data.hostStates[actionTarget.id],
          data.autoConnectHostIds
        )
      : 'disconnected',
    hasEverConnected: actionTarget
      ? (data.hostLastConnected[actionTarget.id] ?? null) != null
      : false,
    onDismiss: onCloseActionTarget,
    onReconnect: onReconnectHost,
    onDisconnect: onDisconnectHost,
    onDiagnostics: (hostId) =>
      data.router.push({ pathname: '/connection-log', params: { hostId } }),
    onEdit: onEditHost,
    onRemove: onRequestRemoveHost,
    t
  })

  return (
    <>
      <ActionSheetModal
        visible={actionTarget != null}
        title={actionTarget?.name}
        message={message}
        actions={actions}
        onClose={onCloseActionTarget}
      />
      <ConfirmModal
        visible={confirmRemove != null}
        title={t('home.screen.removeComputerTitle', 'Remove computer')}
        message={t(
          'home.screen.removeComputerMessage',
          'Remove “{{name}}”? You can pair it again later.',
          { name: confirmRemove?.name }
        )}
        confirmLabel={t('common.remove', 'Remove')}
        destructive
        onConfirm={onConfirmRemove}
        onCancel={onCancelRemove}
      />
    </>
  )
}
