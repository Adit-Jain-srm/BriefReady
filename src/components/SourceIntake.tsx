"use client";

import { useEffect, useRef, useState } from "react";
import { Files, X, CircleNotch, ArrowUp } from "@phosphor-icons/react";
import {
  documentsSchema,
  MAX_FILES,
  MAX_PAGES,
  MAX_EVIDENCE_CHARS,
  type EvidenceFile,
} from "@/core/evidence/sources";

interface Props {
  files: EvidenceFile[];
  onChange: (files: EvidenceFile[]) => void;
  disabled: boolean;
  hasText: boolean;
  setBusy: (busy: boolean) => void;
}

export function SourceIntake({
  files,
  onChange,
  disabled,
  setBusy,
  hasText,
}: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const task = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState("");
  const [dragging, setDragging] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  useEffect(
    () => () => {
      task.current?.abort();
      task.current = null;
    },
    [],
  );

  async function add(list: FileList) {
    if (disabled || task.current || !list.length) return;
    const batch = Array.from(list);
    if (files.length + batch.length > MAX_FILES) {
      setIssues([
        `You can attach up to ${MAX_FILES} files. Remove a file or choose a smaller batch.`,
      ]);
      return;
    }
    const controller = new AbortController();
    task.current = controller;
    setBusy(true);
    setIssues([]);
    const next = [...files];
    const notes: string[] = [];
    try {
      for (const file of batch) {
        const report = (step: string) => {
          if (task.current === controller)
            setProgress(`${file.name} · ${step}`);
        };
        report("Opening…");
        try {
          const { extractFile } = await import("@/lib/intake/extract");
          const { source, empty } = await extractFile(
            file,
            controller.signal,
            report,
          );
          if (controller.signal.aborted) break;
          if (next.some((f) => f.name === source.name)) {
            let n = 2;
            while (next.some((f) => f.name === `${source.name} (${n})`)) n++;
            source.name += ` (${n})`;
          }
          if (
            source.pages.reduce((n, p) => n + p.text.length, 0) >
            MAX_EVIDENCE_CHARS
          )
            throw new Error("Too much text in this document.");
          const checked = documentsSchema.safeParse([...next, source]);
          if (!checked.success)
            throw new Error(checked.error.issues[0].message);
          next.push(source);
          if (empty.length)
            notes.push(
              `${file.name} · No readable text on page(s) ${empty.join(", ")}.`,
            );
        } catch (error) {
          if (controller.signal.aborted) break;
          const reason =
            error instanceof Error
              ? error.message
              : "Could not read this file.";
          notes.push(`${file.name} · ${reason.slice(0, 150)}`);
        }
      }
      if (task.current === controller && !controller.signal.aborted) {
        if (next.length !== files.length) onChange(next);
        setIssues(notes);
      }
    } finally {
      if (task.current === controller) {
        task.current = null;
        setProgress("");
        setBusy(false);
      }
    }
  }

  return (
    <div className="source-intake">
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        aria-label="Choose source files"
        accept=".pdf,.docx,.png,.jpg,.jpeg,.webp"
        disabled={disabled || !!progress}
        onChange={(event) => {
          if (event.target.files) void add(event.target.files);
          event.target.value = "";
        }}
      />
      {progress ? (
        <div className="source-drop">
          <CircleNotch className="analyse-stream__spin" size={23} aria-hidden />
          <span role="status">{progress}</span>
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => task.current?.abort()}
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="source-drop"
          data-dragging={dragging}
          disabled={disabled}
          onClick={() => picker.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void add(e.dataTransfer.files);
          }}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              void add(e.clipboardData.files);
            }
          }}
        >
          <Files size={24} weight="duotone" aria-hidden />
          <span>
            <strong>Add files</strong> or drop them here
            <small>PDF, DOCX, PNG, JPG or WebP · 12 MB each</small>
          </span>
          <span className="font-mono text-xs">
            {files.length}/{MAX_FILES}
          </span>
        </button>
      )}
      {issues.length > 0 && (
        <div role="alert" className="border-l-2 border-ink pl-3 text-sm">
          {issues.map((issue, i) => (
            <p key={i}>{issue}</p>
          ))}
        </div>
      )}
      {files.length > 0 && (
        <div>
          <p className="mb-2 text-xs text-muted" role="status">
            {files.length} attached · Open a file to review its text. Order
            files oldest first.{hasText ? " Pasted text comes first." : ""} A
            revision replaces conflicting decisions on the same topic.
          </p>
          {files.map((file, i) => {
            const ocr = file.pages.some((p) => p.confidence != null);
            return (
              <div className="source-file" key={file.id}>
                <details>
                  <summary>
                    <strong>{file.name}</strong>
                    <small>
                      {file.pages.length}{" "}
                      {file.pages.length === 1 ? "page" : "pages"}
                      {ocr ? " · Check OCR" : ""}
                      {file.revision ? " · Revision" : ""}
                    </small>
                  </summary>
                  {file.kind === "docx" && (
                    <p className="text-xs text-muted">
                      Word page numbers follow saved page breaks. Flowing text
                      can print differently.
                    </p>
                  )}
                  {file.pages.map((page) => (
                    <div key={page.page} className="my-2">
                      <p className="font-mono text-xs">
                        Page {page.page}
                        {page.confidence != null
                          ? ` · OCR confidence ${page.confidence}%`
                          : ""}
                      </p>
                      <p className="mt-1 max-h-44 overflow-auto whitespace-pre-wrap bg-background p-3 text-sm">
                        {page.text}
                      </p>
                    </div>
                  ))}
                </details>
                <div className="flex">
                  {i > 0 && (
                    <button
                      type="button"
                      className="grid min-h-11 min-w-11 place-items-center"
                      aria-label={`Move ${file.name} earlier`}
                      title="Move earlier"
                      disabled={disabled || !!progress}
                      onClick={() => {
                        const ordered = [...files];
                        [ordered[i - 1], ordered[i]] = [
                          ordered[i],
                          ordered[i - 1],
                        ];
                        onChange(ordered);
                      }}
                    >
                      <ArrowUp size={17} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="grid min-h-11 min-w-11 place-items-center"
                    aria-label={`Remove ${file.name}`}
                    disabled={disabled || !!progress}
                    onClick={() => {
                      setIssues([]);
                      onChange(files.filter((f) => f.id !== file.id));
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>
                {(hasText || i > 0 || file.revision) && (
                  <label className="flex min-h-11 items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={!!file.revision}
                      disabled={disabled || !!progress}
                      onChange={(e) =>
                        onChange(
                          files.map((f, j) =>
                            i === j ? { ...f, revision: e.target.checked } : f,
                          ),
                        )
                      }
                    />
                    Revision of earlier sources
                  </label>
                )}
              </div>
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted">
        Files stay on this device. English OCR reads images. Analysis sends
        extracted text and source details to BriefReady. This browser saves a
        local draft. Up to {MAX_PAGES} pages total.
      </p>
    </div>
  );
}
