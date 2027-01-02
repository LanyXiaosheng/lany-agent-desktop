import { type ClipboardImageDimensions } from '../../../../src/shared/clipboard/clipboard-image'
import type { LongImageTile } from '../../../../src/shared/clipboard/long-image-tiles'
import type {
  PickedMobileFile,
  PickedMobileImage
} from '../../platform/media-picking/media-picker-contract'
import {
  agentReadablePickedFileWith,
  fitMobileAgentImageBase64SourcesWith,
  fitMobileAgentImageBase64With,
  fitMobileAgentImagesWith,
  fitMobileAgentImageWith,
  MobileImageCountError,
  type AgentImageFitPlatform
} from './mobile-agent-image-fit-core'

// Page-only: decodes and re-encodes through the WebView's canvas.

const DATA_URL_PREFIX_RE = /^data:image\/[a-z0-9.+-]+;base64,/i
const JPEG_QUALITY = 0.85

function drawJpegBase64(
  image: HTMLImageElement,
  size: ClipboardImageDimensions,
  source: LongImageTile
): string {
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  try {
    const context = canvas.getContext('2d')
    if (context === null) {
      throw new Error('Failed to encode image')
    }
    // JPEG has no alpha, so transparent pixels would otherwise turn black.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size.width, size.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      image,
      source.x,
      source.y,
      source.width,
      source.height,
      0,
      0,
      size.width,
      size.height
    )
    const encoded = canvas.toDataURL('image/jpeg', JPEG_QUALITY).replace(DATA_URL_PREFIX_RE, '')
    if (encoded.length === 0) {
      throw new Error('Failed to encode image')
    }
    return encoded
  } finally {
    // Release the WebView canvas backing store immediately between tiles.
    canvas.width = 0
    canvas.height = 0
  }
}

const webPlatform: AgentImageFitPlatform = {
  async load({ base64, mimeType }) {
    const image = new Image()
    image.src = `data:${mimeType};base64,${base64}`
    try {
      await image.decode()
    } catch (error) {
      image.src = ''
      throw error
    }
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      encodeJpegBase64(tile, size) {
        return drawJpegBase64(image, size, tile)
      },
      dispose() {
        image.src = ''
      }
    }
  }
}

export { MobileImageCountError }

export async function fitMobileAgentImageBase64Sources(
  data: string,
  mimeHint?: string
): Promise<string[]> {
  return fitMobileAgentImageBase64SourcesWith(webPlatform, data, mimeHint)
}

/** One picked photo may become several tiles, so callers get them in source order. */
export async function fitMobileAgentImages(
  image: PickedMobileImage,
  maxImages?: number,
  canContinue?: () => boolean
): Promise<PickedMobileImage[]> {
  return fitMobileAgentImagesWith(webPlatform, image, maxImages, canContinue)
}

/** A single terminal paste always includes the whole image. */
export async function fitMobileAgentImageBase64(data: string, mimeHint?: string): Promise<string> {
  return fitMobileAgentImageBase64With(webPlatform, data, mimeHint)
}

/** Files-app picks that aren't images carry a fileName and upload as-is. */
export async function fitMobileAgentImage(image: PickedMobileImage): Promise<PickedMobileImage> {
  return fitMobileAgentImageWith(webPlatform, image)
}

/** A HEIC/HEIF/TIFF picked from Files becomes a JPEG when this WebView decodes it; otherwise it goes as picked. */
export async function agentReadablePickedFile(file: PickedMobileFile): Promise<PickedMobileFile> {
  return agentReadablePickedFileWith(webPlatform, file)
}
