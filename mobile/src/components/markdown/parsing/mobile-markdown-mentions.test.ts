import { describe, expect, it } from 'vitest'
import { drawMobileMarkdownTextMentions } from './mobile-markdown-mentions'

type TestNode = { type: string; value?: string; url?: string; children?: TestNode[] }

function paragraph(children: TestNode[]): TestNode {
  return { type: 'root', children: [{ type: 'paragraph', children }] }
}

function inlineChildren(root: TestNode): TestNode[] {
  return root.children?.[0]?.children ?? []
}

describe('drawMobileMarkdownTextMentions', () => {
  it('highlights @everyone and known multi-word group member names', () => {
    const tree = paragraph([
      { type: 'text', value: '到，产品在。@everyone 请 @MAC 个人助手 和 @运营 看一下。' }
    ])
    drawMobileMarkdownTextMentions(tree, ['产品', '运营', 'MAC 个人助手'], true, true)

    expect(inlineChildren(tree)).toEqual([
      { type: 'text', value: '到，产品在。' },
      { type: 'mention', value: '@everyone' },
      { type: 'text', value: ' 请 ' },
      { type: 'mention', value: '@MAC 个人助手' },
      { type: 'text', value: ' 和 ' },
      { type: 'mention', value: '@运营' },
      { type: 'text', value: ' 看一下。' }
    ])
  })

  it('highlights standalone generic @keyword mentions in chat prose', () => {
    const tree = paragraph([
      { type: 'text', value: '@everyone 开始，顺便叫上 @frontend-dev 和 @审核员' }
    ])
    drawMobileMarkdownTextMentions(tree, [], true, true)

    expect(inlineChildren(tree)).toEqual([
      { type: 'mention', value: '@everyone' },
      { type: 'text', value: ' 开始，顺便叫上 ' },
      { type: 'mention', value: '@frontend-dev' },
      { type: 'text', value: ' 和 ' },
      { type: 'mention', value: '@审核员' }
    ])
  })

  it('highlights /xxx slash commands and skill tokens while ignoring paths and prose slashes', () => {
    const tree = paragraph([
      {
        type: 'text',
        value:
          '/lany-cli 测试一下，支持 /plan 和（/dbs:check），忽略商业/决策思考、10/20、/Users/foo/bar 和 /foo.ts'
      },
      { type: 'inlineCode', value: '/lany-cli' }
    ])
    drawMobileMarkdownTextMentions(tree, [], false, true)

    expect(inlineChildren(tree)).toEqual([
      { type: 'slashCommand', value: '/lany-cli' },
      { type: 'text', value: ' 测试一下，支持 ' },
      { type: 'slashCommand', value: '/plan' },
      { type: 'text', value: ' 和（' },
      { type: 'slashCommand', value: '/dbs:check' },
      { type: 'text', value: '），忽略商业/决策思考、10/20、/Users/foo/bar 和 /foo.ts' },
      { type: 'inlineCode', value: '/lany-cli' }
    ])
  })

  it('ignores emails, scoped packages, file paths, decorators, and inline code', () => {
    const tree = paragraph([
      {
        type: 'text',
        value: '联系 dev@example.com，升级 @scope/pkg，看 @src/app.ts 或 @Component()，保留 @产品'
      },
      { type: 'inlineCode', value: '@everyone' }
    ])
    drawMobileMarkdownTextMentions(tree, ['产品'], true, true)

    expect(inlineChildren(tree)).toEqual([
      {
        type: 'text',
        value: '联系 dev@example.com，升级 @scope/pkg，看 @src/app.ts 或 @Component()，保留 '
      },
      { type: 'mention', value: '@产品' },
      { type: 'inlineCode', value: '@everyone' }
    ])
  })
})
