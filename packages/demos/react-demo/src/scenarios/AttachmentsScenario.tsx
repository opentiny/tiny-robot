import { useState } from 'react'
import { Attachments, type Attachment } from '@opentiny/tiny-robot-react'

const report = { id: 'report', url: '/report.pdf', status: 'error', message: 'Upload interrupted' } satisfies Attachment
const notes = { id: 'notes', url: '/notes.txt', status: 'success' } satisfies Attachment
const archive = {
  id: 'archive',
  url: '/quarterly-accounting-archive-with-a-long-filename.txt',
  status: 'success',
} satisfies Attachment
const imageUrl = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/%3E'

export function AttachmentsScenario({ visual = false }: { visual?: boolean }) {
  const [items, setItems] = useState<Attachment[]>([report, notes])
  const [disabled, setDisabled] = useState(false)
  const [narrow, setNarrow] = useState(false)
  const [cancelPreview, setCancelPreview] = useState(false)
  const [calls, setCalls] = useState<unknown[][]>([])
  const record = (...args: unknown[]) => setCalls((current) => [...current, args])
  const visualItems: Attachment[] = [
    notes,
    { id: 'summary', url: '/summary.pdf', status: 'success' },
    { ...report, name: 'quarterly-accounting-report-with-a-long-filename.pdf' },
  ]

  return (
    <section aria-label="Attachments">
      <div data-testid="attachment-host" style={visual || narrow ? { width: '320px', maxWidth: '100%' } : undefined}>
        <Attachments
          items={visual ? visualItems : items}
          disabled={disabled}
          wrap={!visual && !narrow}
          variant="card"
          onRetry={(file) => {
            record('retry', file.id)
            setItems((current) =>
              current.map((item) => (item.id === file.id ? { ...item, status: 'success', message: '' } : item)),
            )
          }}
          onDownload={(event, file) => {
            if (file.id !== 'local') event.preventDefault()
            record('download', file.id)
          }}
          onPreview={(event, file) => {
            if (cancelPreview) event.preventDefault()
            record('preview', file.id)
          }}
          onRemove={(file) => record('remove', file.id)}
          onItemsChange={(remaining) => {
            record(
              'update:items',
              remaining.map(({ id }) => id),
            )
            setItems(remaining)
          }}
        />
      </div>
      {!visual && (
        <>
          <div className="demo-row">
            <button type="button" onClick={() => setItems([])}>
              Clear attachments
            </button>
            <button
              type="button"
              onClick={() => {
                setItems([report, notes])
                setDisabled(true)
              }}
            >
              Restore disabled attachments
            </button>
            <button
              type="button"
              onClick={() => {
                setNarrow(true)
                setItems([notes, archive, report])
              }}
            >
              Show narrow list
            </button>
            <button
              type="button"
              onClick={() =>
                setItems([
                  { id: 'first', name: 'first.png', url: imageUrl },
                  { id: 'second', name: 'second.png', url: imageUrl },
                  { id: 'failed', name: 'failed.png', url: imageUrl, status: 'error' },
                ])
              }
            >
              Show preview files
            </button>
            <button type="button" onClick={() => setCancelPreview(true)}>
              Cancel previews
            </button>
            <button
              type="button"
              onClick={() => setItems([{ id: 'local', rawFile: new File(['local attachment contents'], 'local.txt') }])}
            >
              Show local file
            </button>
          </div>
          <output data-testid="attachment-calls">{JSON.stringify(calls)}</output>
        </>
      )}
    </section>
  )
}

const fixtureUrl = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="160" height="120"/%3E'
const filesAndStatus: Attachment[] = [
  { id: 'att-1', name: 'visual-baseline-spec.pdf', url: fixtureUrl, size: 245760, fileType: 'pdf', status: 'success' },
  {
    id: 'att-2',
    name: 'component-matrix.xlsx',
    url: fixtureUrl,
    size: 51200,
    fileType: 'excel',
    status: 'uploading',
    message: '上传中 65%',
  },
  {
    id: 'att-3',
    name: 'architecture-diagram.png',
    url: fixtureUrl,
    size: 128000,
    fileType: 'image',
    status: 'success',
  },
  {
    id: 'att-4',
    name: 'broken-upload.docx',
    url: fixtureUrl,
    size: 18432,
    fileType: 'word',
    status: 'error',
    message: '上传失败',
  },
]

export function AttachmentsVisual({ scenario }: { scenario: string }) {
  return (
    <section className="visual-stage-box">
      {scenario === 'no-wrap-end' ? <AttachmentsScenario visual /> : <Attachments items={filesAndStatus} wrap />}
    </section>
  )
}
