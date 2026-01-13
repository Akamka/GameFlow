import {
  GddSectionType,
  GddSectionStatus,
  GddTemplateScope,
  PrismaClient,
} from "@prisma/client";

export type TemplateBlueprintGroup = {
  id: string;
  title: string;
  order: number;
  collapsedByDefault?: boolean;
};

export type TemplateBlueprintSection = {
  id: string;
  title: string;
  type: GddSectionType;
  groupId?: string;
  order: number;
  level?: number;
  required?: boolean;
  initialContent: string;
};

export type TemplateBlueprint = {
  slug: string;
  name: string;
  description: string;
  tags: string[];
  version: string;
  scope: GddTemplateScope;
  groups: TemplateBlueprintGroup[];
  sections: TemplateBlueprintSection[];
  planningItems?: Array<{
    type: "EPIC" | "TASK";
    title: string;
    description?: string;
    order: number;
    sectionId?: string;
  }>;
};

export const SYSTEM_TEMPLATES: TemplateBlueprint[] = [
  {
    slug: "blank-gdd",
    name: "Blank",
    description: "Start from a single notes section.",
    tags: ["blank"],
    version: "1.0",
    scope: GddTemplateScope.SYSTEM,
    groups: [{ id: "core", title: "CORE", order: 1 }],
    sections: [
      {
        id: "notes",
        title: "Notes",
        type: GddSectionType.OTHER,
        groupId: "core",
        order: 1,
        required: false,
        initialContent: "",
      },
    ],
  },
  {
    slug: "core-gdd",
    name: "Core GDD",
    description: "The essential sections for a full game overview.",
    tags: ["core", "overview", "production"],
    version: "1.0",
    scope: GddTemplateScope.SYSTEM,
    groups: [
      { id: "core", title: "CORE", order: 1 },
      { id: "content", title: "CONTENT", order: 2 },
      { id: "production", title: "PRODUCTION", order: 3 },
    ],
    sections: [
      {
        id: "high-concept",
        title: "High Concept",
        type: GddSectionType.NARRATIVE,
        groupId: "core",
        order: 1,
        required: true,
        initialContent: [
          "- One sentence pitch",
          "- Core fantasy",
          "- Unique hook",
        ].join("\n"),
      },
      {
        id: "pillars",
        title: "Game Pillars",
        type: GddSectionType.SYSTEM,
        groupId: "core",
        order: 2,
        required: true,
        initialContent: [
          "- Pillar 1 (player fantasy)",
          "- Pillar 2 (system strength)",
          "- Pillar 3 (market hook)",
        ].join("\n"),
      },
      {
        id: "target-audience",
        title: "Target Audience",
        type: GddSectionType.CONTENT,
        groupId: "core",
        order: 3,
        required: false,
        initialContent: [
          "- Age range",
          "- Platform",
          "- Comparable titles",
        ].join("\n"),
      },
      {
        id: "gameplay-loop",
        title: "Gameplay Loop",
        type: GddSectionType.GAMEPLAY,
        groupId: "core",
        order: 4,
        required: true,
        initialContent: [
          "1. Discover",
          "2. Engage",
          "3. Reward",
          "4. Progress",
        ].join("\n"),
      },
      {
        id: "systems",
        title: "Core Systems",
        type: GddSectionType.SYSTEM,
        groupId: "core",
        order: 5,
        required: true,
        initialContent: [
          "- Combat",
          "- Progression",
          "- Economy",
          "- Meta loop",
        ].join("\n"),
      },
      {
        id: "content-scope",
        title: "Content Scope",
        type: GddSectionType.CONTENT,
        groupId: "content",
        order: 1,
        required: true,
        initialContent: [
          "- Levels / worlds",
          "- Characters",
          "- Items",
          "- Locations",
        ].join("\n"),
      },
      {
        id: "ux-ui",
        title: "UX / UI",
        type: GddSectionType.UX,
        groupId: "content",
        order: 2,
        required: false,
        initialContent: [
          "- Core screens",
          "- Navigation map",
          "- Onboarding",
        ].join("\n"),
      },
      {
        id: "progression",
        title: "Progression",
        type: GddSectionType.BALANCE,
        groupId: "content",
        order: 3,
        required: true,
        initialContent: [
          "- Player growth curve",
          "- Unlock cadence",
          "- Economy sinks",
        ].join("\n"),
      },
      {
        id: "tech-notes",
        title: "Technical Notes",
        type: GddSectionType.TECH,
        groupId: "production",
        order: 1,
        required: false,
        initialContent: [
          "- Engine choice",
          "- Target platforms",
          "- Tools / pipeline",
        ].join("\n"),
      },
      {
        id: "risks",
        title: "Risks",
        type: GddSectionType.PRODUCTION,
        groupId: "production",
        order: 2,
        required: true,
        initialContent: [
          "- Scope risks",
          "- Tech risks",
          "- Production risks",
        ].join("\n"),
      },
    ],
  },
  {
    slug: "combat-focus",
    name: "Combat Focus",
    description: "Combat rules, tuning targets, and readability.",
    tags: ["combat", "balance"],
    version: "1.0",
    scope: GddTemplateScope.SYSTEM,
    groups: [
      { id: "combat", title: "COMBAT", order: 1 },
      { id: "balance", title: "BALANCE", order: 2 },
    ],
    sections: [
      {
        id: "combat-goals",
        title: "Combat Goals",
        type: GddSectionType.GAMEPLAY,
        groupId: "combat",
        order: 1,
        required: true,
        initialContent: [
          "- Feel targets",
          "- Readability",
          "- Skill ceiling",
        ].join("\n"),
      },
      {
        id: "player-kit",
        title: "Player Kit",
        type: GddSectionType.SYSTEM,
        groupId: "combat",
        order: 2,
        required: true,
        initialContent: [
          "- Core moves",
          "- Resources",
          "- Cooldowns",
        ].join("\n"),
      },
      {
        id: "enemy-archetypes",
        title: "Enemy Archetypes",
        type: GddSectionType.SYSTEM,
        groupId: "combat",
        order: 3,
        required: true,
        initialContent: [
          "- Roles",
          "- Behaviors",
          "- Weaknesses",
        ].join("\n"),
      },
      {
        id: "damage-model",
        title: "Damage Model",
        type: GddSectionType.BALANCE,
        groupId: "balance",
        order: 1,
        required: true,
        initialContent: [
          "- Time to kill",
          "- Armor / shields",
          "- Crit rules",
        ].join("\n"),
      },
      {
        id: "telemetry",
        title: "Telemetry",
        type: GddSectionType.BALANCE,
        groupId: "balance",
        order: 2,
        required: false,
        initialContent: [
          "- Key metrics",
          "- Tuning thresholds",
        ].join("\n"),
      },
    ],
  },
];

export async function ensureSystemTemplates(
  prisma: PrismaClient,
  creatorId: string
) {
  for (const template of SYSTEM_TEMPLATES) {
    const existing = await prisma.gddTemplate.findUnique({
      where: { slug: template.slug },
      select: { id: true },
    });
    if (existing) continue;

    await prisma.$transaction(async (tx) => {
      const created = await tx.gddTemplate.create({
        data: {
          slug: template.slug,
          name: template.name,
          description: template.description,
          tags: template.tags,
          version: template.version,
          scope: template.scope,
          createdById: creatorId,
        },
      });

      const groupMap = new Map<string, string>();
      for (const group of template.groups) {
        const createdGroup = await tx.gddTemplateGroup.create({
          data: {
            templateId: created.id,
            title: group.title,
            order: group.order,
            collapsedByDefault: group.collapsedByDefault ?? false,
          },
        });
        groupMap.set(group.id, createdGroup.id);
      }

      const sectionMap = new Map<string, string>();
      for (const section of template.sections) {
        const createdSection = await tx.gddTemplateSection.create({
          data: {
            templateId: created.id,
            groupId: section.groupId ? groupMap.get(section.groupId) : null,
            title: section.title,
            type: section.type,
            order: section.order,
            level: section.level ?? 2,
            required: section.required ?? false,
            initialContent: section.initialContent,
            defaultStatus: GddSectionStatus.DRAFT,
          },
        });
        sectionMap.set(section.id, createdSection.id);
      }

      if (template.planningItems?.length) {
        for (const item of template.planningItems) {
          await tx.gddTemplatePlanningItem.create({
            data: {
              templateId: created.id,
              sectionTemplateId: item.sectionId
                ? sectionMap.get(item.sectionId) ?? null
                : null,
              type: item.type,
              title: item.title,
              description: item.description ?? null,
              order: item.order,
            },
          });
        }
      }
    });
  }
}
