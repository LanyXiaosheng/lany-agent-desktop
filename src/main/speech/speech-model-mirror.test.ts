import { describe, expect, it } from 'vitest'
import { buildHfMirrorUrl } from './speech-model-mirror'

describe('speech model mirror URL builder', () => {
  it('rewrites canonical huggingface.co resolve URLs to hf-mirror.com without ?download=true', () => {
    expect(
      buildHfMirrorUrl(
        'https://huggingface.co/handy-computer/SenseVoiceSmall-gguf/resolve/4a08b8e9/SenseVoiceSmall-Q8_0.gguf?download=true'
      )
    ).toBe(
      'https://hf-mirror.com/handy-computer/SenseVoiceSmall-gguf/resolve/4a08b8e9/SenseVoiceSmall-Q8_0.gguf'
    )
  })

  it('returns null for non-huggingface URLs', () => {
    expect(buildHfMirrorUrl('https://example.com/model.gguf')).toBeNull()
  })
})
