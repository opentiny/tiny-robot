import { expect, test } from '../../../test/component-test'
import { markdownToHtml, serializeMarkdown } from '../../src/skill-extension-detail/markdown-editor'
import { isSkillPathTaken } from '../../src/skill-extension-detail/skillFileOperations'

test('preserves table code and list paragraph boundaries when serializing Markdown', () => {
  const markdown = serializeMarkdown({
    type: 'doc',
    content: [
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableHeader',
                attrs: { align: null },
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'a | b', marks: [{ type: 'code' }] }],
                  },
                ],
              },
            ],
          },
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableCell',
                attrs: { align: null },
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'a \\| b', marks: [{ type: 'code' }] }],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'first paragraph' }] },
              { type: 'paragraph', content: [{ type: 'text', text: 'second paragraph' }] },
            ],
          },
        ],
      },
    ],
  })

  expect(markdown).toContain('| `a \\| b` |')
  expect(markdown).toContain('| `a \\\\| b` |')
  expect(markdownToHtml(markdown)).toContain('<code>a | b</code>')
  expect(markdownToHtml(markdown)).toContain('<code>a \\| b</code>')
  expect(markdown).toContain('- first paragraph\n\n  second paragraph')
})

test('treats explicit directory ancestors as occupied paths', () => {
  expect(isSkillPathTaken('drafts.md', [], ['drafts.md/empty'])).toBe(true)
  expect(isSkillPathTaken('drafts.md/other', [], ['drafts.md/empty'])).toBe(false)
  expect(isSkillPathTaken('Drafts.md', [], ['drafts.md/empty'], 'drafts.md')).toBe(false)
  expect(isSkillPathTaken('archive', [], ['archive/empty'], 'drafts.md')).toBe(true)
})
