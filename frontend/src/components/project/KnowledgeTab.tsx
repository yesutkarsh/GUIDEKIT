'use client'

import { useState, useEffect, useRef, useCallback, ChangeEvent, FormEvent } from 'react'
import {
  FileText,
  Upload,
  Plus,
  CheckCircle2,
  AlertCircle,
  FileCode,
  BookOpen,
  X,
  UploadCloud,
  Sparkles,
} from 'lucide-react'
import { api } from '@/lib/api'
import { HoldButton } from '@/components/ui/HoldButton'
import { FuseButton } from '@/components/ui/FuseButton'
import { Modal } from '@heroui/react/modal'
import { Button } from '@heroui/react/button'
import { Spinner } from '@heroui/react/spinner'
import { Alert } from '@heroui/react/alert'
import { Skeleton } from '@heroui/react/skeleton'
import { toast } from '@heroui/react/toast'
import type { KnowledgeSourceItem } from '@/lib/types'
import styles from './ProjectWorkspace.module.css'

interface KnowledgeTabProps {
  projectId: string
}

export function KnowledgeTab({ projectId }: KnowledgeTabProps) {
  const [sources, setSources] = useState<KnowledgeSourceItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Upload file state
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgressText, setUploadProgressText] = useState('')
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Paste text modal state
  const [showPasteModal, setShowPasteModal] = useState(false)
  const [pasteTitle, setPasteTitle] = useState('')
  const [pasteContent, setPasteContent] = useState('')
  const [isSubmittingText, setIsSubmittingText] = useState(false)

  const loadSources = useCallback(async () => {
    try {
      setIsLoading(true)
      const data = await api.knowledge.list(projectId)
      setSources(data)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load knowledge sources'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    loadSources()
  }, [loadSources])

  // ESC key for modal
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && showPasteModal) {
        setShowPasteModal(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showPasteModal])

  const processFile = async (file: File) => {
    setIsUploading(true)
    setError(null)
    setSuccess(null)
    setUploadProgressText(`Uploading and chunking "${file.name}"...`)

    try {
      const res = await api.knowledge.upload(projectId, file)
      const successMsg = `Indexed "${file.name}" into ${res.indexed_chunks} semantic chunks.`
      setSuccess(successMsg)
      toast.success(successMsg)
      await loadSources()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to upload document'
      setError(msg)
      toast.danger(msg)
    } finally {
      setIsUploading(false)
      setUploadProgressText('')
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    await processFile(file)
  }

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      await processFile(file)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const handleTextSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!pasteTitle.trim() || !pasteContent.trim()) {
      setError('Please provide both a document title and content body.')
      return
    }

    setIsSubmittingText(true)
    setError(null)
    setSuccess(null)

    try {
      const res = await api.knowledge.indexText(projectId, {
        title: pasteTitle.trim(),
        content: pasteContent.trim(),
      })
      const msg = `Indexed "${pasteTitle}" into ${res.indexed_chunks} semantic chunks.`
      setSuccess(msg)
      toast.success(msg)
      setPasteTitle('')
      setPasteContent('')
      setShowPasteModal(false)
      await loadSources()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to index text knowledge'
      setError(msg)
      toast.danger(msg)
    } finally {
      setIsSubmittingText(false)
    }
  }

  const handleDelete = async (sourceId: string, title: string) => {
    setError(null)
    try {
      await api.knowledge.delete(projectId, sourceId)
      setSources((prev) => prev.filter((s) => s.id !== sourceId))
      toast.success(`Removed "${title}" from index.`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete knowledge source'
      setError(msg)
      toast.danger(msg)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".pdf,.txt,.md,.markdown"
        style={{ display: 'none' }}
      />

      {/* Unified Compact Upload Surface (Eliminating duplication & saving space) */}
      <div className="flex flex-col items-center justify-between gap-5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] p-5 md:flex-row">
        <div
          className={`flex w-full flex-1 cursor-pointer flex-col items-center gap-4 rounded-[4px] border border-dashed p-5 transition-colors sm:flex-row ${
            isDragOver ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--control)] bg-[var(--bg)] hover:border-[var(--accent)]'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              fileInputRef.current?.click()
            }
          }}
          aria-label="Click or drag and drop to upload document"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[var(--line)] bg-[var(--surface)] text-[var(--accent)]">
            {isUploading ? (
              <Spinner size="sm" className="text-[var(--accent)]" />
            ) : (
              <UploadCloud size={20} strokeWidth={1.75} />
            )}
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="m-0 text-sm font-medium text-[var(--text)]">
              {isUploading
                ? uploadProgressText || 'Generating semantic embeddings...'
                : isDragOver
                ? 'Drop document to index...'
                : 'Click to upload or drag & drop files here'}
            </p>
            <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-[var(--subtle)] sm:justify-start">
              <span>Formats:</span>
              <span className="rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">PDF</span>
              <span className="rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">MD</span>
              <span className="rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">TXT</span>
            </div>
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center justify-center gap-2 border-t border-[var(--line)] pt-3 sm:flex-col md:w-auto md:border-l md:border-t-0 md:pl-5 md:pt-0">
          <span className="hidden text-xs font-medium text-[var(--subtle)] sm:inline">Or manually add:</span>
          <button
            type="button"
            onClick={() => setShowPasteModal(true)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-[var(--control)] bg-[var(--bg)] px-4 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--raised)] md:w-auto"
          >
            <Plus size={14} strokeWidth={2} />
            <span>Paste Text / FAQ</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <Alert status="danger" className="rounded-[6px] border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-4 text-[var(--danger)]">
          <Alert.Indicator>
            <AlertCircle size={18} />
          </Alert.Indicator>
          <Alert.Content>
            <Alert.Title className="text-sm font-semibold">Knowledge Base Error</Alert.Title>
            <Alert.Description className="mt-1 text-xs">{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      {success && (
        <div className="flex items-center justify-between rounded-[6px] border border-[var(--accent)]/40 bg-[var(--surface)] p-3.5 text-[var(--text)]">
          <div className="flex items-center gap-2 text-xs">
            <CheckCircle2 size={16} className="shrink-0 text-[var(--success)]" aria-hidden="true" />
            <span className="font-medium text-[var(--text)]">{success}</span>
          </div>
          <button
            onClick={() => setSuccess(null)}
            className="rounded-[4px] p-1 text-[var(--subtle)] hover:text-[var(--text)]"
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Sources Table */}
      <div className={styles.sourcesTableCard}>
        <div className={styles.sourcesTableHeader}>
          <div className={styles.sourcesTableTitle}>
            <BookOpen size={16} className="text-[var(--accent)]" aria-hidden="true" />
            <span>Indexed Knowledge Documents ({sources.length})</span>
          </div>
          {sources.length > 0 && (
            <span className="text-xs text-[var(--subtle)]">
              Grounding GuideBot in live vector index
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3 p-8">
            <Skeleton className="h-10 w-full rounded-[4px]" />
            <Skeleton className="h-12 w-full rounded-[4px]" />
            <Skeleton className="h-12 w-full rounded-[4px]" />
          </div>
        ) : sources.length === 0 ? (
          <div className="px-6 py-16 text-center text-[var(--muted)]">
            <BookOpen size={32} className="mx-auto mb-3 text-[var(--subtle)]" aria-hidden="true" />
            <p className="m-0 mb-1 text-sm font-semibold text-[var(--text)]">
              No knowledge documents indexed yet
            </p>
            <p className="m-0 mx-auto max-w-md text-xs text-[var(--muted)]">
              Upload customer manuals, policies, or product FAQs above so GuideBot answers questions with factual precision.
            </p>
          </div>
        ) : (
          <div className={styles.tableScrollArea}>
            <table className={styles.sourcesTable} aria-label="Indexed knowledge sources table">
              <thead>
                <tr>
                  <th scope="col">Document Title</th>
                  <th scope="col">Format</th>
                  <th scope="col">Semantic Chunks</th>
                  <th scope="col">Indexed Date</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((src) => {
                  const isPdf = src.source_type === 'pdf'
                  const isMd = src.source_type === 'markdown'

                  return (
                    <tr key={src.id} className={styles.sourcesTableRow}>
                      <td>
                        <div className={styles.docTitleCell}>
                          {isPdf ? (
                            <FileText size={17} className={styles.docIconPdf} aria-hidden="true" />
                          ) : isMd ? (
                            <FileCode size={17} className={styles.docIconMd} aria-hidden="true" />
                          ) : (
                            <BookOpen size={17} className={styles.docIconTxt} aria-hidden="true" />
                          )}
                          <span className="truncate max-w-[340px]">{src.title}</span>
                        </div>
                      </td>

                      <td>
                        <span className={styles.typeBadge}>
                          {src.source_type}
                        </span>
                      </td>

                      <td>
                        <span className={styles.chunkBadge}>
                          <Sparkles size={11} aria-hidden="true" />
                          <span>{src.chunk_count} chunks</span>
                        </span>
                      </td>

                      <td className="text-xs tabular-nums text-[var(--muted)]">
                        {new Date(src.created_at).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        {/* React Bits HoldButton for safe, tactile deletion */}
                        <HoldButton
                          onHoldComplete={() => handleDelete(src.id, src.title)}
                          iconOnly
                          size="sm"
                          label={`Hold to delete ${src.title}`}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Paste Raw Text Modal with Clean, Soft Input Borders (No Black Borders) */}
      <Modal isOpen={showPasteModal} onOpenChange={(open) => setShowPasteModal(open)}>
        <Modal.Backdrop className={styles.modalOverlay} isDismissable={!isSubmittingText}>
          <Modal.Container className={styles.modalContent} placement="center">
            <Modal.Dialog aria-label="Add text knowledge or FAQ">
              <form onSubmit={handleTextSubmit}>
                <Modal.Header className={styles.modalHeader}>
                  <Modal.Heading className={styles.modalTitle}>
                    Add Text Knowledge / Policy / FAQ
                  </Modal.Heading>
                  <Modal.CloseTrigger
                    className={styles.modalCloseBtn}
                    aria-label="Close dialog"
                    isDisabled={isSubmittingText}
                  >
                    <X size={18} aria-hidden="true" />
                  </Modal.CloseTrigger>
                </Modal.Header>

                <Modal.Body className={styles.modalBody}>
                  <div className={styles.formField}>
                    <label htmlFor="paste-doc-title" className={styles.fieldLabel}>
                      Document Title
                    </label>
                    <input
                      id="paste-doc-title"
                      type="text"
                      required
                      placeholder="e.g. Cancellation & Refund Policy"
                      value={pasteTitle}
                      onChange={(e) => setPasteTitle(e.target.value)}
                      className={styles.fieldInput}
                    />
                    <span className={styles.fieldHint}>
                      A descriptive title helps vector embeddings match user questions.
                    </span>
                  </div>

                  <div className={styles.formField}>
                    <label htmlFor="paste-doc-content" className={styles.fieldLabel}>
                      Content Body
                    </label>
                    <textarea
                      id="paste-doc-content"
                      required
                      placeholder="Paste policy rules, terms, step instructions, or FAQs here..."
                      value={pasteContent}
                      onChange={(e) => setPasteContent(e.target.value)}
                      rows={6}
                      className={styles.fieldTextarea}
                    />
                    <span className={styles.fieldHint}>
                      {pasteContent.length} characters entered. Document will be indexed into semantic chunks.
                    </span>
                  </div>
                </Modal.Body>

                <Modal.Footer className={styles.modalFooter}>
                  <button
                    type="button"
                    onClick={() => setShowPasteModal(false)}
                    disabled={isSubmittingText}
                    className={styles.modalCancelBtn}
                  >
                    Cancel
                  </button>

                  {/* FuseButton for Primary Embedding Action */}
                  <FuseButton
                    type="submit"
                    variant="primary"
                    isLoading={isSubmittingText}
                    loadingText="Indexing Document..."
                    icon={<Sparkles size={14} aria-hidden="true" />}
                    size="sm"
                    disabled={!pasteTitle.trim() || !pasteContent.trim()}
                  >
                    Index Content
                  </FuseButton>
                </Modal.Footer>
              </form>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </div>
  )
}
