import {
  AGENT_IMAGE_MAX_BYTES,
  AGENT_IMAGE_MAX_LONG_EDGE,
  CLIPBOARD_IMAGE_MAX_PIXELS,
  CLIPBOARD_IMAGE_TOO_LARGE_ERROR,
  clipboardImageSizeWithinEdge,
  encodeClipboardImageWithinLimit,
  type ClipboardImageDimensions
} from '../../../../src/shared/clipboard/clipboard-image'
import {
  AGENT_SESSION_MESSAGE_IMAGE_MAX_COUNT,
  base64DecodedByteLength
} from '../../../../src/shared/agent-session/agent-session-attachments'
import {
  detectImageFileExtension,
  detectImageFileSignature,
  type ImageFileSignature
} from '../../../../src/shared/file-content/image-file-signature'
import { tiffFirstPage } from '../../../../src/shared/file-content/agent-image-container-structure'
import {
  longImageTileCount,
  longImageTileIsLegible,
  longImageTiles,
  type LongImageTile
} from '../../../../src/shared/clipboard/long-image-tiles'
import { decodeBase64Bytes } from '../../transport/encryption/base64-byte-codec'
import type {
  PickedMobileFile,
  PickedMobileImage
} from '../../platform/media-picking/media-picker-contract'
import { isAgentConvertibleImagePath } from '../../../../src/shared/native-chat/input/composer/agent-inline-image-types'

const DATA_URL_PREFIX_RE = /^data:image\/[a-z0-9.+-]+;base64,/i
const SIGNATURE_BASE64_CHARS = 16

export type AgentImageTileEncoder = {
  readonly width: number
  readonly height: number
  encodeJpegBase64(tile: LongImageTile, size: ClipboardImageDimensions): string | Promise<string>
  dispose(): void
}

export type AgentImageFitPlatform = {
  load(input: {
    readonly base64: string
    readonly mimeType: string
    readonly signature: ImageFileSignature | null
    readonly signatureBytes: Uint8Array
  }): Promise<AgentImageTileEncoder>
}

/** Fit one long-image tile inside both the edge and byte budget, cropping only that slice. */
async function encodeTileBase64(
  decoder: AgentImageTileEncoder,
  tile: LongImageTile
): Promise<string> {
  if (tile.width * tile.height > CLIPBOARD_IMAGE_MAX_PIXELS) {
    throw new Error(CLIPBOARD_IMAGE_TOO_LARGE_ERROR)
  }
  const size = clipboardImageSizeWithinEdge(tile, AGENT_IMAGE_MAX_LONG_EDGE)
  return encodeClipboardImageWithinLimit(
    size,
    async (target) => {
      if (!longImageTileIsLegible(target)) {
        throw new Error(CLIPBOARD_IMAGE_TOO_LARGE_ERROR)
      }
      return decoder.encodeJpegBase64(tile, target)
    },
    base64DecodedByteLength,
    AGENT_IMAGE_MAX_BYTES
  )
}

type FittedSource = {
  readonly base64: string
  readonly mime?: string
}

/**
 * Shrink a photo to what agents accept; small images in formats they read pass through unchanged.
 * A tall screenshot is cut into overlapping, readable tiles instead of being scaled down until its
 * width collapses (#52258), and comes back in source order.
 */
async function fitSources(
  platform: AgentImageFitPlatform,
  data: string,
  mimeHint: string | undefined,
  mode: 'split' | 'whole',
  maxImages = AGENT_SESSION_MESSAGE_IMAGE_MAX_COUNT,
  canContinue?: () => boolean
): Promise<FittedSource[]> {
  if (canContinue?.() === false) {
    return []
  }
  if (mode === 'split' && maxImages < 1) {
    throw new MobileImageCountError()
  }
  const base64 = data.replace(DATA_URL_PREFIX_RE, '')
  const signatureBytes = decodeBase64Bytes(base64.slice(0, SIGNATURE_BASE64_CHARS))
  const signature = detectImageFileSignature(signatureBytes)
  let decoder: AgentImageTileEncoder | null = null
  try {
    try {
      decoder = await platform.load({
        base64,
        mimeType: signature?.mimeType ?? mimeHint ?? 'image/png',
        signature,
        signatureBytes
      })
    } catch (error) {
      if (canContinue?.() === false) {
        return []
      }
      // A format agents read uploads as picked; anything else would reach them as an unreadable .png.
      if (signature !== null) {
        return [{ base64, mime: signature.mimeType }]
      }
      throw error
    }
    if (canContinue?.() === false) {
      return []
    }
    if (decoder === null) {
      throw new Error('Failed to decode image')
    }
    const decoded = decoder
    const source = { width: decoded.width, height: decoded.height }
    const size = clipboardImageSizeWithinEdge(source, AGENT_IMAGE_MAX_LONG_EDGE)
    const unchanged = size.width === source.width && size.height === source.height
    if (
      unchanged &&
      signature !== null &&
      base64DecodedByteLength(base64) <= AGENT_IMAGE_MAX_BYTES
    ) {
      return [{ base64, mime: signature.mimeType }]
    }
    const whole = { x: 0, y: 0, ...source }
    const tileCount = mode === 'whole' ? 1 : longImageTileCount(source, AGENT_IMAGE_MAX_LONG_EDGE)
    if (tileCount === 0) {
      throw new Error(CLIPBOARD_IMAGE_TOO_LARGE_ERROR)
    }
    if (tileCount > 1) {
      if (tileCount > maxImages) {
        throw new MobileImageCountError()
      }
      if (!longImageTileIsLegible(source)) {
        throw new Error(CLIPBOARD_IMAGE_TOO_LARGE_ERROR)
      }
    }
    const tiles = mode === 'whole' ? [whole] : longImageTiles(source, AGENT_IMAGE_MAX_LONG_EDGE)
    if (tiles.length === 0) {
      throw new Error(CLIPBOARD_IMAGE_TOO_LARGE_ERROR)
    }
    // One tile is the old path exactly; several mean the width survived instead of collapsing.
    if (tiles.length === 1) {
      return [
        {
          base64: await encodeClipboardImageWithinLimit(
            size,
            (target) => decoded.encodeJpegBase64(whole, target),
            base64DecodedByteLength,
            AGENT_IMAGE_MAX_BYTES
          ),
          mime: 'image/jpeg'
        }
      ]
    }
    const encoded: FittedSource[] = []
    for (let index = 0; index < tiles.length; index += 1) {
      if (index > 0) {
        // Yield to the task queue so input and draft cancellation run between tile encodes.
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0)
        })
      }
      if (canContinue?.() === false) {
        return []
      }
      encoded.push({
        base64: await encodeTileBase64(decoded, tiles[index]!),
        mime: 'image/jpeg'
      })
    }
    return encoded
  } finally {
    decoder?.dispose()
  }
}

export class MobileImageCountError extends Error {}

export async function fitMobileAgentImageBase64SourcesWith(
  platform: AgentImageFitPlatform,
  data: string,
  mimeHint?: string
): Promise<string[]> {
  return (await fitSources(platform, data, mimeHint, 'split')).map(({ base64 }) => base64)
}

/** One picked photo may become several tiles, so callers get them in source order. */
export async function fitMobileAgentImagesWith(
  platform: AgentImageFitPlatform,
  image: PickedMobileImage,
  maxImages = AGENT_SESSION_MESSAGE_IMAGE_MAX_COUNT,
  canContinue?: () => boolean
): Promise<PickedMobileImage[]> {
  if (canContinue?.() === false) {
    return []
  }
  if (image.fileName !== undefined) {
    if (maxImages < 1) {
      throw new MobileImageCountError()
    }
    return [image]
  }
  const sources = await fitSources(
    platform,
    image.base64,
    image.mime,
    'split',
    maxImages,
    canContinue
  )
  const tiled = sources.length > 1
  return sources.map(({ base64, mime }) => ({
    ...image,
    base64,
    ...(mime !== undefined ? { mime } : {}),
    // Each tile is a cropped slice, so none of them should preview the uncut original URI.
    ...(tiled ? { uri: undefined } : {})
  }))
}

/** A single terminal paste always includes the whole image. */
export async function fitMobileAgentImageBase64With(
  platform: AgentImageFitPlatform,
  data: string,
  mimeHint?: string
): Promise<string> {
  const [whole] = await fitSources(platform, data, mimeHint, 'whole')
  return whole.base64
}

/** Files-app picks that aren't images carry a fileName and upload as-is. */
export async function fitMobileAgentImageWith(
  platform: AgentImageFitPlatform,
  image: PickedMobileImage
): Promise<PickedMobileImage> {
  if (image.fileName !== undefined) {
    return image
  }
  const [whole] = await fitSources(platform, image.base64, image.mime, 'whole')
  return {
    ...image,
    base64: whole.base64,
    ...(whole.mime !== undefined ? { mime: whole.mime } : {})
  }
}

/** A HEIC/HEIF/TIFF picked from Files becomes a JPEG when the device decodes it; otherwise it goes as picked. */
export async function agentReadablePickedFileWith(
  platform: AgentImageFitPlatform,
  file: PickedMobileFile
): Promise<PickedMobileFile> {
  if (!isAgentConvertibleImagePath(file.name)) {
    return file
  }
  // One JPEG would drop a scan's later pages, so such a TIFF goes as picked. Its directory can sit at
  // the end of the file, so only a TIFF is read whole.
  const signature = decodeBase64Bytes(file.base64.slice(0, SIGNATURE_BASE64_CHARS))
  const bytes =
    detectImageFileExtension(signature) === 'tiff' ? decodeBase64Bytes(file.base64) : null
  const view = bytes && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view && tiffFirstPage(view)?.severalPages !== false) {
    return file
  }
  try {
    const base64 = await fitMobileAgentImageBase64With(platform, file.base64, file.mime)
    return {
      name: `${file.name.replace(/\.[^.]+$/, '')}.jpg`,
      mime: 'image/jpeg',
      byteLength: base64DecodedByteLength(base64),
      base64
    }
  } catch {
    return file
  }
}
