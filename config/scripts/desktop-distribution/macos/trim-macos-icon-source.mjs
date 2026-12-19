#!/usr/bin/env node
// Trim the macOS safe-area inset from one iconset PNG and re-square it at the exact slot size,
// so small list-view slots draw the glyph at full size. Reuses the Windows ICO trim math so both
// platforms agree on what "trimmed" means. iconutil drops frames whose pixels don't match the slot.
import { readFileSync, writeFileSync } from 'node:fs'
import {
  cropImage,
  decodePng,
  encodePng,
  findOpaqueBounds,
  resizeImage,
  squareWithMargin
} from '../windows/trim-windows-icon-source.mjs'

export function trimIconInset(pngBuffer, size, marginRatio) {
  const source = decodePng(pngBuffer)
  const bounds = findOpaqueBounds(source)
  if (!bounds) {
    return pngBuffer
  }
  const squared = squareWithMargin(cropImage(source, bounds), marginRatio)
  return encodePng(resizeImage(squared, size, size))
}

function main() {
  const [, , input, output = input, size, margin = '0'] = process.argv
  if (!input || !size) {
    console.error('Usage: trim-macos-icon-source.mjs <png> [out.png] <size> [marginRatio]')
    process.exit(1)
  }
  writeFileSync(output, trimIconInset(readFileSync(input), Number(size), Number(margin)))
}

if (process.argv[1]?.endsWith('trim-macos-icon-source.mjs')) {
  main()
}
