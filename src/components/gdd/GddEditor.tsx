
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type GddDoc = {
  id: string;
  title: string;
  content: string;
  trash: string;
  updatedAt: Date;
};

type Section = {
  id: string;
  title: string;
  level: number;
  body: string;
  order: number;
  required: boolean;
  type: string;
  status: string;
  group?: string | null;
  templateSectionId?: string | null;
  isTrashed?: boolean;
};

type ViewMode = "source" | "live" | "reading";

type GddEditorProps = {
  doc: GddDoc;
  sections: Section[];
  trashSections: Section[];
  canEdit: boolean;
  canDelete: boolean;
  onSave: (formData: FormData) => void;
  onDelete: (formData: FormData) => void;
};

const createSectionId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `section-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const createEmptySection = (order = 0): Section => ({
  id: createSectionId(),
  title: "Notes",
  level: 2,
  body: "",
  order,
  required: false,
  type: "OTHER",
  status: "DRAFT",
  group: null,
  templateSectionId: null,
  isTrashed: false,
});

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderInline(text: string) {
  const codeTokens: string[] = [];
  let safe = escapeHtml(text);

  safe = safe.replace(/`([^`]+)`/g, (_match, code) => {
    codeTokens.push(code);
    return `%%CODE${codeTokens.length - 1}%%`;
  });

  safe = safe.replace(/!\[\[([^\]]+)\]\]/g, '<span class="md-embed">$1</span>');
  safe = safe.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a class="md-link" href="$2" target="_blank" rel="noreferrer">$1</a>'
  );
  safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  safe = safe.replace(
    /(^|\s)#([a-zA-Z0-9_-]+)/g,
    '$1<span class="md-tag">#$2</span>'
  );

  safe = safe.replace(/%%CODE(\d+)%%/g, (_match, index) => {
    const code = codeTokens[Number(index)] ?? "";
    return `<code>${code}</code>`;
  });

  return safe;
}

function isTableDivider(line: string) {
  return (
    /^\s*\|?(\s*:?-+:?\s*\|)+\s*$/.test(line) ||
    /^\s*:?-+:?(\s*\|\s*:?-+:?)+\s*$/.test(line)
  );
}

function isTableLine(line: string) {
  const trimmed = line.trim();
  const pipes = (trimmed.match(/\|/g) || []).length;
  return pipes >= 2 && trimmed.startsWith("|");
}

function parseTableRow(line: string) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) {
    trimmed = trimmed.slice(1);
  }
  if (trimmed.endsWith("|")) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.split("|").map((cell) => cell.trim());
}

function renderReadingMarkdown(source: string) {
  const lines = source.split(/\r?\n/);
  const output: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let listItems: string[] = [];
  let paragraphLines: string[] = [];
  let tableRows: { cells: string[]; divider: boolean }[] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    output.push(`<p>${paragraphLines.join("<br />")}</p>`);
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    output.push(`<ul>${listItems.join("")}</ul>`);
    listItems = [];
  };

  const flushCode = () => {
    if (!codeLines.length) return;
    output.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
    codeLines = [];
  };

  const flushTable = () => {
    if (!tableRows.length) return;
    const dividerIndex = tableRows.findIndex((row) => row.divider);
    let headRows: string[][] = [];
    let bodyRows: string[][] = [];
    if (dividerIndex === 1) {
      headRows = [tableRows[0].cells];
      bodyRows = tableRows.slice(2).map((row) => row.cells);
    } else {
      bodyRows = tableRows.filter((row) => !row.divider).map((row) => row.cells);
    }

    const headHtml = headRows.length
      ? `<thead><tr>${headRows[0]
          .map((cell) => `<th>${renderInline(cell)}</th>`)
          .join("")}</tr></thead>`
      : "";
    const bodyHtml = bodyRows.length
      ? `<tbody>${bodyRows
          .map(
            (row) =>
              `<tr>${row
                .map((cell) => `<td>${renderInline(cell)}</td>`)
                .join("")}</tr>`
          )
          .join("")}</tbody>`
      : "";

    output.push(`<table class="md-table">${headHtml}${bodyHtml}</table>`);
    tableRows = [];
  };

  lines.forEach((line) => {
    if (line.startsWith("```")) {
      flushParagraph();
      flushList();
      flushTable();
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        inCode = true;
      }
      return;
    }

    if (inCode) {
      codeLines.push(escapeHtml(line));
      return;
    }

    if (isTableLine(line)) {
      flushParagraph();
      flushList();
      tableRows.push({
        cells: parseTableRow(line),
        divider: isTableDivider(line),
      });
      return;
    }

    if (tableRows.length) {
      flushTable();
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      const level = headingMatch[1].length;
      output.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      return;
    }

    const taskMatch = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/);
    if (taskMatch) {
      flushParagraph();
      const checked = taskMatch[1].toLowerCase() === "x";
      const text = renderInline(taskMatch[2]);
      listItems.push(
        `<li class="md-task"><input type="checkbox" ${
          checked ? "checked" : ""
        } disabled /><span>${text}</span></li>`
      );
      return;
    }

    const listMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (listMatch) {
      flushParagraph();
      listItems.push(`<li>${renderInline(listMatch[1])}</li>`);
      return;
    }

    const quoteMatch = line.match(/^>\s+(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      flushList();
      output.push(`<blockquote>${renderInline(quoteMatch[1])}</blockquote>`);
      return;
    }

    if (!line.trim()) {
      flushParagraph();
      flushList();
      return;
    }

    paragraphLines.push(renderInline(line));
  });

  flushParagraph();
  flushList();
  flushTable();
  if (inCode) {
    flushCode();
  }

  return output.join("\n");
}

function renderLiveMarkdown(source: string, activeLine: number) {
  const lines = source.split(/\r?\n/);
  const output: string[] = [];
  let inCode = false;

  lines.forEach((line, index) => {
    const isActive = index === activeLine;
    const safeLine = escapeHtml(line);

    if (line.startsWith("```")) {
      inCode = !inCode;
      output.push(
        `<div class="md-line md-fence ${isActive ? "md-raw" : ""}">${
          isActive ? safeLine || "&nbsp;" : "&nbsp;"
        }</div>`
      );
      return;
    }

    if (inCode) {
      output.push(
        `<div class="md-line md-code">${
          safeLine || "&nbsp;"
        }</div>`
      );
      return;
    }

    if (isActive) {
      output.push(
        `<div class="md-line md-raw">${safeLine || "&nbsp;"}</div>`
      );
      return;
    }

    if (isTableLine(line)) {
      output.push(
        `<div class="md-line md-table-line">${
          safeLine || "&nbsp;"
        }</div>`
      );
      return;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      output.push(
        `<div class="md-line md-h${level}">${renderInline(
          headingMatch[2]
        )}</div>`
      );
      return;
    }

    const taskMatch = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/);
    if (taskMatch) {
      const checked = taskMatch[1].toLowerCase() === "x";
      const text = renderInline(taskMatch[2]);
      output.push(
        `<div class="md-line md-task"><span class="md-check ${
          checked ? "checked" : ""
        }"></span><span class="md-task-text">${text}</span></div>`
      );
      return;
    }

    const listMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (listMatch) {
      output.push(
        `<div class="md-line md-li"><span class="md-bullet">&bull;</span><span>${renderInline(
          listMatch[1]
        )}</span></div>`
      );
      return;
    }

    const quoteMatch = line.match(/^>\s+(.*)$/);
    if (quoteMatch) {
      output.push(
        `<div class="md-line md-quote">${renderInline(quoteMatch[1])}</div>`
      );
      return;
    }

    if (!line.trim()) {
      output.push('<div class="md-line">&nbsp;</div>');
      return;
    }

    output.push(`<div class="md-line">${renderInline(line)}</div>`);
  });

  if (lines.length === 0) {
    output.push('<div class="md-line">&nbsp;</div>');
  }

  return output.join("");
}

function getLineIndex(value: string, position: number) {
  if (position <= 0) return 0;
  return value.slice(0, position).split(/\r?\n/).length - 1;
}

export function GddEditor({
  doc,
  sections: initialSections,
  trashSections,
  canEdit,
  canDelete,
  onSave,
  onDelete,
}: GddEditorProps) {
  const initialSectionsValue = useMemo(
    () => (initialSections.length ? initialSections : [createEmptySection(0)]),
    [initialSections]
  );
  const [title, setTitle] = useState(doc.title);
  const [sections, setSections] = useState<Section[]>(
    () => initialSectionsValue
  );
  const [activeId, setActiveId] = useState(
    () => initialSectionsValue[0]?.id ?? createSectionId()
  );
  const [trash, setTrash] = useState<Section[]>(
    () => trashSections ?? []
  );
  const [viewMode, setViewMode] = useState<ViewMode>("live");
  const [activeLine, setActiveLine] = useState(0);
  const [trashOpen, setTrashOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const formRef = useRef<HTMLFormElement | null>(null);
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const dirtyRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const activeSection = sections.find((section) => section.id === activeId);
  const activeBody = activeSection?.body ?? "";
  const effectiveViewMode = canEdit ? viewMode : "reading";
  const sectionsPayload = useMemo(
    () =>
      JSON.stringify(
        sections.map((section) => ({
          id: section.id,
          title: section.title,
          body: section.body,
          level: section.level,
          order: section.order,
          required: section.required,
          type: section.type,
          status: section.status,
          group: section.group ?? null,
          templateSectionId: section.templateSectionId ?? null,
        }))
      ),
    [sections]
  );
  const trashPayload = useMemo(
    () =>
      JSON.stringify(
        trash.map((section) => ({
          id: section.id,
          title: section.title,
          body: section.body,
          level: section.level,
          order: section.order,
          required: section.required,
          type: section.type,
          status: section.status,
          group: section.group ?? null,
          templateSectionId: section.templateSectionId ?? null,
        }))
      ),
    [trash]
  );
  const livePreviewHtml = useMemo(
    () => renderLiveMarkdown(activeBody, activeLine),
    [activeBody, activeLine]
  );
  const readingHtml = useMemo(
    () => renderReadingMarkdown(activeBody),
    [activeBody]
  );

  const activateSection = (id: string) => {
    setActiveId(id);
    setActiveLine(0);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = () => setMenuOpen(false);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("click", handleClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("click", handleClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!canEdit) return;
    if (!dirtyRef.current) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      if (!dirtyRef.current) return;
      formRef.current?.requestSubmit();
      dirtyRef.current = false;
    }, 800);
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [sectionsPayload, trashPayload, title, canEdit]);

  const updateActiveBody = (value: string) => {
    dirtyRef.current = true;
    setSections((prev) =>
      prev.map((section) =>
        section.id === activeId ? { ...section, body: value } : section
      )
    );
  };

  const updateSelectionLine = (input?: HTMLTextAreaElement | null) => {
    const target = input ?? inputRef.current;
    if (!target) return;
    setActiveLine(getLineIndex(target.value, target.selectionStart ?? 0));
  };

  const handleTitleChange = (value: string) => {
    dirtyRef.current = true;
    setTitle(value);
  };

  const handleSectionChange = (value: string) => {
    updateActiveBody(value);
  };

  const handleRenameSection = (value: string) => {
    if (!activeSection) return;
    dirtyRef.current = true;
    setSections((prev) =>
      prev.map((section) =>
        section.id === activeSection.id
          ? { ...section, title: value || "Untitled" }
          : section
      )
    );
  };

  const handleAddSection = () => {
    const nextId = createSectionId();
    const next: Section = {
      id: nextId,
      title: "New section",
      level: 2,
      body: "",
      order: sections.length,
      required: false,
      type: "OTHER",
      status: "DRAFT",
      group: null,
      templateSectionId: null,
      isTrashed: false,
    };
    dirtyRef.current = true;
    setSections((prev) => [...prev, next]);
    activateSection(next.id);
  };

  const handleRemoveSection = (sectionId: string) => {
    if (!confirm("Move section to trash?")) return;
    const target = sections.find((section) => section.id === sectionId);
    if (!target) return;
    const nextSections = sections.filter((section) => section.id !== sectionId);
    const nextTrash = [
      { ...target, isTrashed: true },
      ...trash.filter((section) => section.id !== sectionId),
    ];
    const fallbackSection = nextSections[0] ?? createEmptySection(0);
    dirtyRef.current = true;
    setSections(nextSections.length ? nextSections : [fallbackSection]);
    setTrash(nextTrash);
    activateSection(fallbackSection.id);
  };

  const handleRestoreSection = (sectionId: string) => {
    const target = trash.find((section) => section.id === sectionId);
    if (!target) return;
    const nextTrash = trash.filter((section) => section.id !== sectionId);
    const nextSections = [
      ...sections.filter((section) => section.id !== sectionId),
      { ...target, isTrashed: false },
    ];
    dirtyRef.current = true;
    setTrash(nextTrash);
    setSections(nextSections);
    activateSection(target.id);
  };

  const handleDeleteForever = (sectionId: string) => {
    if (!confirm("Delete section forever?")) return;
    dirtyRef.current = true;
    setTrash((prev) => prev.filter((section) => section.id !== sectionId));
  };

  const handleClearTrash = () => {
    if (!confirm("Delete all trashed sections forever?")) return;
    dirtyRef.current = true;
    setTrash([]);
  };

  const handleContextMenu = (event: React.MouseEvent) => {
    if (!canEdit) return;
    event.preventDefault();
    setMenuPos({ x: event.clientX, y: event.clientY });
    setMenuOpen(true);
  };

  const updateTextWithSelection = (
    nextValue: string,
    selectionStart: number,
    selectionEnd: number
  ) => {
    updateActiveBody(nextValue);
    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(selectionStart, selectionEnd);
      updateSelectionLine(input);
    });
  };

  const applyWrap = (prefix: string, suffix = prefix) => {
    const input = inputRef.current;
    if (!input) return;
    const value = input.value;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const selected = value.slice(start, end);
    const nextValue =
      value.slice(0, start) + prefix + selected + suffix + value.slice(end);
    const cursor = start + prefix.length;
    const nextEnd = selected ? end + prefix.length : cursor;
    updateTextWithSelection(nextValue, cursor, nextEnd);
    setMenuOpen(false);
  };

  const applyLinePrefix = (prefix: string) => {
    const input = inputRef.current;
    if (!input) return;
    const value = input.value;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const lineEndIndex = value.indexOf("\n", end);
    const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
    const block = value.slice(lineStart, lineEnd);
    const lines = block.split("\n");
    const updatedLines = lines.map((line) => {
      const trimmed = line.replace(/^#{1,3}\s+/, "");
      if (prefix.startsWith("#")) {
        return `${prefix}${trimmed}`;
      }
      if (line.startsWith(prefix)) return line;
      return `${prefix}${line}`;
    });
    const updated = updatedLines.join("\n");
    const nextValue = value.slice(0, lineStart) + updated + value.slice(lineEnd);
    const firstDelta = updatedLines[0].length - lines[0].length;
    const totalDelta = updated.length - block.length;
    updateTextWithSelection(
      nextValue,
      start + firstDelta,
      end + totalDelta
    );
    setMenuOpen(false);
  };

  const applyCodeBlock = () => {
    const input = inputRef.current;
    if (!input) return;
    const value = input.value;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const selected = value.slice(start, end);
    const before = value.slice(0, start);
    const after = value.slice(end);
    const prefix = before && !before.endsWith("\n") ? "\n" : "";
    const suffix = after && !after.startsWith("\n") ? "\n" : "";
    const block = `${prefix}\`\`\`\n${selected}\n\`\`\`${suffix}`;
    const nextValue = `${before}${block}${after}`;
    const cursor = start + prefix.length + 4;
    updateTextWithSelection(nextValue, cursor, cursor + selected.length);
    setMenuOpen(false);
  };

  const applyHeading = (level: number) => {
    applyLinePrefix(`${"#".repeat(level)} `);
  };

  const applyList = () => {
    applyLinePrefix("- ");
  };

  const applyQuote = () => {
    applyLinePrefix("> ");
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!canEdit) return;
    const isCtrl = event.ctrlKey || event.metaKey;
    if (!isCtrl) return;

    const key = event.key.toLowerCase();
    if (key === "b") {
      event.preventDefault();
      applyWrap("**");
    }
    if (key === "i") {
      event.preventDefault();
      applyWrap("*");
    }
    if (key === "k" && event.shiftKey) {
      event.preventDefault();
      applyWrap("`");
    }
    if (key === "1") {
      event.preventDefault();
      applyHeading(1);
    }
    if (key === "2") {
      event.preventDefault();
      applyHeading(2);
    }
    if (key === "3") {
      event.preventDefault();
      applyHeading(3);
    }
  };

  const handleScroll = () => {
    if (!overlayRef.current || !inputRef.current) return;
    overlayRef.current.scrollTop = inputRef.current.scrollTop;
    overlayRef.current.scrollLeft = inputRef.current.scrollLeft;
  };

  return (
    <form ref={formRef} action={onSave} className="space-y-4">
      <input type="hidden" name="docId" value={doc.id} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="sections" value={sectionsPayload} />
      <input type="hidden" name="trashSections" value={trashPayload} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <input
            value={title}
            onChange={(event) => handleTitleChange(event.target.value)}
            disabled={!canEdit}
            className="w-full bg-transparent text-xl font-semibold text-foreground outline-none"
          />
          <div className="text-xs text-muted">
            Last updated {doc.updatedAt.toLocaleString("en-US")}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border bg-[rgba(245,242,236,0.05)] p-1 text-xs">
            {(["source", "live", "reading"] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (!canEdit) return;
                  setViewMode(mode);
                }}
                disabled={!canEdit}
                className={`rounded-full px-3 py-1 text-xs transition ${
                  effectiveViewMode === mode
                    ? "bg-accent text-black"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {mode === "source"
                  ? "Source"
                  : mode === "live"
                    ? "Live"
                    : "Reading"}
              </button>
            ))}
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-full bg-accent px-3 py-2 text-xs font-semibold text-black hover:bg-accent-2"
              >
                Save
              </button>
              {canDelete && (
                <button
                  type="submit"
                  formAction={onDelete}
                  className="rounded-full border border-rose-300 px-3 py-2 text-xs text-rose-200 hover:border-rose-200"
                >
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <aside className="panel-soft p-3">
          <div className="text-xs uppercase tracking-[0.3em] text-muted">
            Sections
          </div>
          <div className="mt-3 space-y-2 text-sm">
            {sections.map((section) => (
              <div
                key={section.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 transition ${
                  activeId === section.id
                    ? "bg-[rgba(103,232,249,0.12)] text-foreground"
                    : "text-muted hover:bg-[rgba(245,242,236,0.06)] hover:text-foreground"
                }`}
              >
                <button
                  type="button"
                  onClick={() => activateSection(section.id)}
                  className="flex-1 text-left"
                >
                  {section.title}
                </button>
                {section.required && (
                  <span className="rounded-full border border-border px-2 py-0.5 text-[9px] uppercase text-muted">
                    Req
                  </span>
                )}
                {canEdit && sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(section.id)}
                    className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted hover:border-rose-300 hover:text-rose-200"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={handleAddSection}
              className="mt-4 w-full rounded-xl border border-border px-3 py-2 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
            >
              Add section
            </button>
          )}
          <div className="mt-4 border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setTrashOpen((prev) => !prev)}
              className="w-full rounded-xl border border-border px-3 py-2 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
            >
              {trashOpen ? "Hide trash" : "Open trash"} ({trash.length})
            </button>
            {trashOpen && (
              <div className="mt-3">
                <div className="text-xs uppercase tracking-[0.3em] text-muted">
                  Trash
                </div>
                {trash.length === 0 ? (
                  <div className="mt-2 text-xs text-muted">Empty</div>
                ) : (
                  <div className="mt-2 space-y-2 text-xs">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={handleClearTrash}
                        className="w-full rounded-full border border-rose-300 px-3 py-1 text-[10px] text-rose-200 hover:border-rose-200"
                      >
                        Clear trash
                      </button>
                    )}
                    {trash.map((section) => (
                      <div
                        key={section.id}
                        className="rounded-xl border border-border px-3 py-2 text-muted"
                      >
                        <div className="font-medium text-foreground">
                          {section.title}
                        </div>
                        {canEdit ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleRestoreSection(section.id)}
                              className="rounded-full border border-border px-2 py-0.5 text-[10px] text-foreground hover:border-accent-2 hover:text-accent-2"
                            >
                              Restore
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteForever(section.id)}
                              className="rounded-full border border-rose-300 px-2 py-0.5 text-[10px] text-rose-200 hover:border-rose-200"
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          <div className="mt-2 text-[10px] text-muted">
                            View only
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs uppercase tracking-[0.3em] text-muted">
                Section
              </div>
              <input
                value={activeSection?.title ?? ""}
                onChange={(event) => handleRenameSection(event.target.value)}
                disabled={!canEdit}
                className="mt-1 w-full rounded-xl border border-border bg-[rgba(245,242,236,0.04)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
              />
            </div>
            {canEdit && (
              <div className="text-xs text-muted">Right click to format</div>
            )}
          </div>

          {canEdit && effectiveViewMode !== "reading" && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => applyWrap("**")}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Bold
              </button>
              <button
                type="button"
                onClick={() => applyWrap("*")}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Italic
              </button>
              <button
                type="button"
                onClick={() => applyWrap("`")}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Code
              </button>
              <button
                type="button"
                onClick={applyCodeBlock}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Code block
              </button>
              <button
                type="button"
                onClick={() => applyHeading(1)}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                H1
              </button>
              <button
                type="button"
                onClick={() => applyHeading(2)}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                H2
              </button>
              <button
                type="button"
                onClick={() => applyHeading(3)}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                H3
              </button>
              <button
                type="button"
                onClick={applyList}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                List
              </button>
              <button
                type="button"
                onClick={applyQuote}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Quote
              </button>
              <span className="text-[11px] text-muted">
                Ctrl+B, Ctrl+I, Ctrl+Shift+K, Ctrl+1/2/3
              </span>
            </div>
          )}

          {effectiveViewMode === "reading" ? (
            <div
              className="gdd-markdown min-h-[320px] rounded-2xl border border-border bg-[rgba(245,242,236,0.04)] px-4 py-3 text-sm text-foreground"
              dangerouslySetInnerHTML={{ __html: readingHtml }}
            />
          ) : (
            <div
              className="relative min-h-[320px]"
              onContextMenu={handleContextMenu}
            >
              {effectiveViewMode === "live" && (
                <div
                  ref={overlayRef}
                  className="gdd-live-overlay gdd-markdown pointer-events-none absolute inset-0 overflow-auto px-4 py-3 text-sm"
                  aria-hidden
                  dangerouslySetInnerHTML={{ __html: livePreviewHtml }}
                />
              )}
              <textarea
                ref={inputRef}
                value={activeBody}
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                onChange={(event) => {
                  handleSectionChange(event.target.value);
                  updateSelectionLine(event.target);
                }}
                onSelect={() => updateSelectionLine()}
                onKeyDown={handleKeyDown}
                onClick={() => updateSelectionLine()}
                onKeyUp={() => updateSelectionLine()}
                onScroll={handleScroll}
                disabled={!canEdit}
                wrap="soft"
                className={`gdd-input min-h-[320px] w-full rounded-2xl border border-border bg-[rgba(245,242,236,0.04)] px-4 py-3 text-sm text-foreground outline-none focus:border-accent-2 ${
                  effectiveViewMode === "live" ? "gdd-live-input" : "font-mono"
                }`}
              />
            </div>
          )}
          {!canEdit && (
            <div className="text-xs text-muted">
              View only role. Ask a Lead or Owner to edit.
            </div>
          )}
        </div>
      </div>
      {menuOpen && (
        <div
          className="fixed z-50 w-52 rounded-2xl border border-border bg-panel p-2 text-xs text-foreground shadow-[0_20px_40px_-25px_rgba(0,0,0,0.7)]"
          style={{ left: menuPos.x, top: menuPos.y }}
        >
          <button
            type="button"
            onClick={() => applyWrap("**")}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Bold
          </button>
          <button
            type="button"
            onClick={() => applyWrap("*")}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Italic
          </button>
          <button
            type="button"
            onClick={() => applyWrap("`")}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Inline code
          </button>
          <button
            type="button"
            onClick={applyCodeBlock}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Code block
          </button>
          <div className="my-1 h-px bg-border" />
          <button
            type="button"
            onClick={() => applyHeading(1)}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Heading 1
          </button>
          <button
            type="button"
            onClick={() => applyHeading(2)}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Heading 2
          </button>
          <button
            type="button"
            onClick={() => applyHeading(3)}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Heading 3
          </button>
          <button
            type="button"
            onClick={applyList}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Bullet list
          </button>
          <button
            type="button"
            onClick={applyQuote}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-[rgba(245,242,236,0.06)]"
          >
            Quote
          </button>
        </div>
      )}
    </form>
  );
}
