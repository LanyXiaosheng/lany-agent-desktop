/** Codes sharing a bot throws, which the owner's dialogs map to their own words. */
export const BOT_SHARE_ERRORS = {
  blocked: 'bot_share_secret_found',
  noteSecret: 'bot_share_note_secret',
  expired: 'bot_share_preview_expired',
  prepareAgain: 'bot_share_prepare_again',
  stopped: 'bot_share_link_stopped',
  moved: 'bot_share_link_moved',
  /** The Lany Agent Cloud this app talks to has bot sharing turned off. */
  unavailable: 'bot_share_unavailable',
  /** Lany Agent Cloud refused the bot's picture. */
  avatarRefused: 'bot_share_avatar_refused',
  /** Over Lany Agent Cloud's package size limits or the account's storage. */
  tooLarge: 'bot_share_too_large',
  /** Signed out of Lany Agent. */
  signIn: 'bot_share_sign_in',
  /** The Lany Agent sign-in needs renewing. */
  reconnect: 'bot_share_reconnect',
  /** Lany Agent Cloud couldn't be reached while opening a shared link. */
  unreachable: 'bot_share_unreachable',
  /** The shared bot package requires a newer Lany Agent schema. */
  newerSchema: 'bot-package-newer-schema',
  /** The shared bot package was damaged, unverifiable, or its download grant expired. */
  packageInvalid: 'bot_share_package_invalid'
} as const

export type BotShareErrorCode = (typeof BOT_SHARE_ERRORS)[keyof typeof BOT_SHARE_ERRORS]
