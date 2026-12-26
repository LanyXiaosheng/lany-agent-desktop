// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { NativeChatMarkdown } from './NativeChatMarkdown'

afterEach(() => {
  cleanup()
})

it('renders /xxx slash commands and @xxx mentions as keyword chips while ignoring paths and prose slashes', () => {
  const { container } = render(
    <NativeChatMarkdown
      content="/lany-cli 测试一下，同时通知 @everyone 和 @产品；忽略商业/决策思考、/Users/foo/bar 与 dev@example.com"
      variant="document"
    />
  )

  const slashChips = [...container.querySelectorAll('[data-lany-slash-command]')].map(
    (node) => node.textContent
  )
  const mentionChips = [...container.querySelectorAll('[data-lany-mention]')].map(
    (node) => node.textContent
  )

  expect(slashChips).toEqual(['/lany-cli'])
  expect(mentionChips).toEqual(['@everyone', '@产品'])
})
