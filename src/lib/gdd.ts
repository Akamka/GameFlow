import { GddSectionType, GddSectionStatus } from "@prisma/client";

export type ParsedSection = {
  title: string;
  level: number;
  body: string;
};

export const MIN_SECTION_LENGTH = 40;

export function parseSectionsFromContent(
  content: string,
  allowEmpty = false
): ParsedSection[] {
  if (allowEmpty && !content.trim()) {
    return [];
  }
  const lines = content.split(/\r?\n/);
  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;

  const pushCurrent = () => {
    if (!current) return;
    sections.push({
      ...current,
      body: current.body.trimEnd(),
    });
  };

  lines.forEach((line) => {
    const match = line.match(/^(#{1,3})\s+(.*)$/);
    if (match) {
      pushCurrent();
      const level = match[1].length;
      const title = match[2].trim() || "Untitled";
      current = {
        title,
        level,
        body: "",
      };
      return;
    }

    if (!current) {
      current = {
        title: "Notes",
        level: 2,
        body: line,
      };
      return;
    }

    current.body += (current.body ? "\n" : "") + line;
  });

  pushCurrent();

  if (sections.length === 0 && !allowEmpty) {
    return [
      {
        title: "Notes",
        level: 2,
        body: "",
      },
    ];
  }

  return sections;
}

export function normalizeSectionTitle(value: string) {
  return value.trim().toLowerCase();
}

export function sanitizeScaffold(body: string) {
  const lines = body.split(/\r?\n/);
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (/^[-*]\s+/.test(trimmed)) return line;
      if (/^\[.?\]/.test(trimmed)) return `- ${trimmed}`;
      if (trimmed.startsWith("?")) return `- ${trimmed.replace(/^\?\s*/, "")}`;
      return `- ${trimmed}`;
    })
    .join("\n");
}

export function toSectionType(value: string | null | undefined) {
  if (!value) return GddSectionType.OTHER;
  const upper = value.toUpperCase();
  if (upper in GddSectionType) {
    return GddSectionType[upper as keyof typeof GddSectionType];
  }
  return GddSectionType.OTHER;
}

export function toSectionStatus(value: string | null | undefined) {
  if (!value) return GddSectionStatus.DRAFT;
  const upper = value.toUpperCase();
  if (upper in GddSectionStatus) {
    return GddSectionStatus[upper as keyof typeof GddSectionStatus];
  }
  return GddSectionStatus.DRAFT;
}

export function defaultSectionMeta() {
  return {
    type: GddSectionType.OTHER,
    status: GddSectionStatus.DRAFT,
  };
}
