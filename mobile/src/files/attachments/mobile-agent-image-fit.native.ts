import { File as FsFile, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator'
import type { ClipboardImageDimensions } from '../../../../src/shared/clipboard/clipboard-image'
import { detectImageFileExtension } from '../../../../src/shared/file-content/image-file-signature'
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

// Native counterpart of the page canvas fitter: ImageManipulator decodes, crops and re-encodes on device.

const JPEG_QUALITY = 0.85

function discardQuietly(file: FsFile): void {
  try {
    file.delete()
  } catch {
    // Best effort; the cache is the OS's to reclaim.
  }
}

function discardUriQuietly(uri: string): void {
  try {
    discardQuietly(new FsFile(uri))
  } catch {
    // Best effort; the cache is the OS's to reclaim.
  }
}

async function stageSourceFile(base64: string, extension: string): Promise<FsFile> {
  const file = new FsFile(
    Paths.cache,
    `lany-image-fit-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`
  )
  file.create({ overwrite: true })
  try {
    await file.write(base64, { encoding: 'base64' })
  } catch (error) {
    discardQuietly(file)
    throw error
  }
  return file
}

async function decodeImage(uri: string): Promise<ImageRef> {
  const context = ImageManipulator.manipulate(uri)
  try {
    return await context.renderAsync()
  } finally {
    context.release()
  }
}

async function encodeJpegBase64(
  source: ImageRef,
  sourceSize: ClipboardImageDimensions,
  tile: LongImageTile,
  size: ClipboardImageDimensions
): Promise<string> {
  const context = ImageManipulator.manipulate(source)
  try {
    if (
      tile.x !== 0 ||
      tile.y !== 0 ||
      tile.width !== sourceSize.width ||
      tile.height !== sourceSize.height
    ) {
      context.crop({ originX: tile.x, originY: tile.y, width: tile.width, height: tile.height })
    }
    if (size.width !== tile.width || size.height !== tile.height) {
      context.resize({ width: size.width, height: size.height })
    }
    const rendered = await context.renderAsync()
    try {
      const result = await rendered.saveAsync({
        base64: true,
        compress: JPEG_QUALITY,
        format: SaveFormat.JPEG
      })
      try {
        if (!result.base64) {
          throw new Error('Failed to encode image')
        }
        return result.base64
      } finally {
        discardUriQuietly(result.uri)
      }
    } finally {
      rendered.release()
    }
  } finally {
    context.release()
  }
}

const nativePlatform: AgentImageFitPlatform = {
  async load({ base64, signatureBytes }) {
    const sourceFile = await stageSourceFile(
      base64,
      detectImageFileExtension(signatureBytes) ?? 'img'
    )
    let image: ImageRef | null = null
    try {
      image = await decodeImage(sourceFile.uri)
    } catch (error) {
      discardQuietly(sourceFile)
      throw error
    }
    if (image === null) {
      discardQuietly(sourceFile)
      throw new Error('Failed to decode image')
    }
    const decoded = image
    const sourceSize = { width: decoded.width, height: decoded.height }
    return {
      width: sourceSize.width,
      height: sourceSize.height,
      encodeJpegBase64: (tile, size) => encodeJpegBase64(decoded, sourceSize, tile, size),
      dispose() {
        decoded.release()
        discardQuietly(sourceFile)
      }
    }
  }
}

export { MobileImageCountError }

export async function fitMobileAgentImageBase64Sources(
  data: string,
  mimeHint?: string
): Promise<string[]> {
  return fitMobileAgentImageBase64SourcesWith(nativePlatform, data, mimeHint)
}

/** One picked photo may become several tiles, so callers get them in source order. */
export async function fitMobileAgentImages(
  image: PickedMobileImage,
  maxImages?: number,
  canContinue?: () => boolean
): Promise<PickedMobileImage[]> {
  return fitMobileAgentImagesWith(nativePlatform, image, maxImages, canContinue)
}

/** A single terminal paste always includes the whole image. */
export async function fitMobileAgentImageBase64(data: string, mimeHint?: string): Promise<string> {
  return fitMobileAgentImageBase64With(nativePlatform, data, mimeHint)
}

/** Files-app picks that aren't images carry a fileName and upload as-is. */
export async function fitMobileAgentImage(image: PickedMobileImage): Promise<PickedMobileImage> {
  return fitMobileAgentImageWith(nativePlatform, image)
}

/** A HEIC/HEIF/TIFF picked from Files becomes a JPEG when the device decodes it; otherwise it goes as picked. */
export async function agentReadablePickedFile(file: PickedMobileFile): Promise<PickedMobileFile> {
  return agentReadablePickedFileWith(nativePlatform, file)
}
