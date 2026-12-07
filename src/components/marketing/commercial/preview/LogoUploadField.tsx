"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import {
  clientLogoCheck,
  kindFromExt,
  LOGO_ACCEPT,
  type LogoKind,
} from "@/lib/commercial/logo-magic";
import { cn } from "@/lib/cn";
import styles from "./LogoUploadField.module.css";

type Props = {
  fileName?: string;
  fileSize?: number;
  onFile: (file: File) => void | Promise<void>;
  onClear: () => void;
  className?: string;
  error?: string;
};

function formatSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function LogoUploadField({
  fileName,
  fileSize,
  onFile,
  onClear,
  className,
  error,
}: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState("");
  const [dragging, setDragging] = useState(false);

  async function accept(file: File | undefined | null) {
    if (!file) return;
    const err = clientLogoCheck(file);
    if (err) {
      setLocalError(err);
      return;
    }
    setLocalError("");
    await onFile(file);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void accept(e.dataTransfer.files?.[0]);
  }

  const kind: LogoKind | null = fileName ? kindFromExt(fileName) : null;
  const showErr = error || localError;

  return (
    <div className={cn(styles.root, className)} data-testid="logo-upload">
      <span className={styles.label}>Logo artwork</span>
      {fileName ? (
        <div className={styles.chip}>
          <div>
            <strong>{fileName}</strong>
            <span>
              {fileSize != null ? ` · ${formatSize(fileSize)}` : ""}
              {kind && !["svg", "png", "jpeg"].includes(kind)
                ? " · Vector artwork received, we'll review it for your quote"
                : ""}
            </span>
          </div>
          <button type="button" className={styles.clear} onClick={onClear}>
            Remove
          </button>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={cn(styles.drop, dragging && styles.dropOn)}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <span>Drop logo or browse</span>
          <span className={styles.hint}>
            Vector files (SVG, AI, EPS, PDF) give the most accurate quote. Also
            PNG and JPG. Max 10 MB.
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={LOGO_ACCEPT}
            className={styles.input}
            onChange={(e) => {
              void accept(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {showErr ? <p className={styles.err}>{showErr}</p> : null}
    </div>
  );
}
