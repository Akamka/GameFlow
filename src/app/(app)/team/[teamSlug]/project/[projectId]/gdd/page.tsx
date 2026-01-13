import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getRoleForProject, hasRole, requireProjectRole } from "@/lib/rbac";
import { normalizeParam, resolveProjectId } from "@/lib/data";
import {
  MIN_SECTION_LENGTH,
  normalizeSectionTitle,
  parseSectionsFromContent,
  sanitizeScaffold,
  toSectionStatus,
  toSectionType,
} from "@/lib/gdd";
import { ensureSystemTemplates } from "@/lib/gddTemplates";
import { GddEditor } from "@/components/gdd/GddEditor";

export default async function GddPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string; teamSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId, teamSlug } = await params;
  const filters = await searchParams;
  const safeProjectId = normalizeParam(projectId, "");
  const safeTeamSlug = normalizeParam(teamSlug, "");
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    redirect("/login");
  }
  if (!safeProjectId || !safeTeamSlug) {
    redirect("/select");
  }

  const resolvedProjectId = await resolveProjectId(safeProjectId);
  if (!resolvedProjectId) {
    return null;
  }
  const projectIdValue = resolvedProjectId;

  const role = await getRoleForProject(sessionUser.id, projectIdValue);
  if (!hasRole(role, "VIEWER")) {
    return (
      <div className="panel p-6 text-sm text-muted">
        You do not have access to this project.
      </div>
    );
  }
  const canEdit = hasRole(role, "MEMBER");
  const canDelete = hasRole(role, "LEAD");
  const canTemplate = hasRole(role, "LEAD");

  const project = await prisma.project.findUnique({
    where: { id: projectIdValue },
    select: { teamId: true },
  });

  if (!project) {
    return null;
  }
  const teamId = project.teamId;

  await ensureSystemTemplates(prisma, sessionUser.id);

  const docs = await prisma.gameDesignDoc.findMany({
    where: { projectId: resolvedProjectId },
    orderBy: { updatedAt: "desc" },
  });

  const docParam = Array.isArray(filters.doc) ? filters.doc[0] : filters.doc;
  const selectedDoc = docs.find((doc) => doc.id === docParam) ?? docs[0] ?? null;
  const docIdValue = selectedDoc?.id ?? null;
  const addedCount = Number(Array.isArray(filters.added) ? filters.added[0] : filters.added || 0);
  const skippedCount = Number(
    Array.isArray(filters.skipped) ? filters.skipped[0] : filters.skipped || 0
  );
  const mergedCount = Number(
    Array.isArray(filters.merged) ? filters.merged[0] : filters.merged || 0
  );
  const duplicatedCount = Number(
    Array.isArray(filters.duplicated)
      ? filters.duplicated[0]
      : filters.duplicated || 0
  );
  const templateSaved =
    (Array.isArray(filters.templateSaved)
      ? filters.templateSaved[0]
      : filters.templateSaved) === "1";

  const templates = await prisma.gddTemplate.findMany({
    where: {
      OR: [
        { scope: "SYSTEM" },
        { scope: "TEAM", teamId },
        { scope: "PERSONAL", createdById: sessionUser.id },
      ],
    },
    select: {
      id: true,
      name: true,
      description: true,
      scope: true,
      teamId: true,
      createdById: true,
      groups: { orderBy: { order: "asc" } },
      sections: { orderBy: { order: "asc" } },
    },
    orderBy: [{ scope: "asc" }, { createdAt: "desc" }],
  });

  type TemplateItem = (typeof templates)[number];
  type TemplateGroup = TemplateItem["groups"][number];
  type TemplateSection = TemplateItem["sections"][number];
  const uniqueTemplates: TemplateItem[] = Array.from(
    new Map<string, TemplateItem>(
      templates.map((template: TemplateItem) => [template.id, template])
    ).values()
  );

  const selectedTemplateId = uniqueTemplates[0]?.id ?? "";
  const templatePreview = new Map(
    uniqueTemplates.map((template: TemplateItem) => [
      template.id,
      template.groups.map((group: TemplateGroup) => ({
        ...group,
        sections: template.sections.filter(
          (section: TemplateSection) => section.groupId === group.id
        ),
      })),
    ])
  );

  let sections = docIdValue
    ? await prisma.gameDesignSection.findMany({
        where: { docId: docIdValue, isTrashed: false },
        orderBy: { order: "asc" },
      })
    : [];

  let trashedSections = docIdValue
    ? await prisma.gameDesignSection.findMany({
        where: { docId: docIdValue, isTrashed: true },
        orderBy: { updatedAt: "desc" },
      })
    : [];

  if (selectedDoc && sections.length === 0 && selectedDoc.content.trim()) {
    const parsed = parseSectionsFromContent(selectedDoc.content, true);
    if (parsed.length) {
      await prisma.gameDesignSection.createMany({
        data: parsed.map((section, index) => ({
          docId: selectedDoc.id,
          title: section.title,
          body: section.body,
          level: section.level,
          order: index,
          required: false,
        })),
      });
    }
    sections = await prisma.gameDesignSection.findMany({
      where: { docId: selectedDoc.id, isTrashed: false },
      orderBy: { order: "asc" },
    });
    trashedSections = await prisma.gameDesignSection.findMany({
      where: { docId: selectedDoc.id, isTrashed: true },
      orderBy: { updatedAt: "desc" },
    });
  }

  const requiredSections = sections.filter((section) => section.required);
  const completedRequired = requiredSections.filter(
    (section) => section.body.trim().length >= MIN_SECTION_LENGTH
  );
  const completeness = requiredSections.length
    ? Math.round((completedRequired.length / requiredSections.length) * 100)
    : 100;
  const missingSections = requiredSections
    .filter((section) => section.body.trim().length < MIN_SECTION_LENGTH)
    .map((section) => section.title);

  const editorSections = sections.map((section) => ({
    id: section.id,
    title: section.title,
    body: section.body,
    level: section.level,
    order: section.order,
    required: section.required,
    type: section.type,
    status: section.status,
    group: section.group,
    templateSectionId: section.templateSectionId,
    isTrashed: section.isTrashed,
  }));

  const editorTrashSections = trashedSections.map((section) => ({
    id: section.id,
    title: section.title,
    body: section.body,
    level: section.level,
    order: section.order,
    required: section.required,
    type: section.type,
    status: section.status,
    group: section.group,
    templateSectionId: section.templateSectionId,
    isTrashed: section.isTrashed,
  }));

  async function createDoc(formData: FormData) {
    "use server";
    const auth = await requireProjectRole(projectIdValue, "MEMBER");
    if (!auth.ok) return;
    if (!auth.user) return;
    const title = String(formData.get("title") ?? "").trim();
    const templateId = String(formData.get("templateId") ?? "");
    if (!title) return;
    const template = templateId
      ? await prisma.gddTemplate.findFirst({
          where: {
            id: templateId,
            OR: [
              { scope: "SYSTEM" },
              { scope: "TEAM", teamId },
              { scope: "PERSONAL", createdById: auth.user.id },
            ],
          },
          include: {
            groups: true,
            sections: { orderBy: { order: "asc" } },
            planningItems: { orderBy: { order: "asc" } },
          },
        })
      : null;

    const created = await prisma.$transaction(async (tx) => {
      const doc = await tx.gameDesignDoc.create({
        data: {
          projectId: projectIdValue,
          title,
          content: "",
          trash: "",
          createdById: auth.user.id,
          updatedById: auth.user.id,
        },
      });

      const groupMap = new Map<string, { title: string; order: number }>();
      if (template) {
        template.groups.forEach((group) => {
          groupMap.set(group.id, { title: group.title, order: group.order });
        });
      }

      const sortedSections = template
        ? [...template.sections].sort((a, b) => {
            const groupA = a.groupId ? groupMap.get(a.groupId)?.order ?? 0 : 0;
            const groupB = b.groupId ? groupMap.get(b.groupId)?.order ?? 0 : 0;
            if (groupA !== groupB) return groupA - groupB;
            return a.order - b.order;
          })
        : [];

      const sectionsData =
        template && sortedSections.length
          ? sortedSections.map((section, index) => ({
              docId: doc.id,
              title: section.title,
              body: section.initialContent,
              level: section.level,
              order: index,
              required: section.required,
              type: section.type,
              status: section.defaultStatus,
              group: section.groupId
                ? groupMap.get(section.groupId)?.title ?? null
                : null,
              templateSectionId: section.id,
              isTrashed: false,
            }))
          : [
              {
                docId: doc.id,
                title: "Notes",
                body: "",
                level: 2,
                order: 0,
                required: false,
                type: toSectionType("OTHER"),
                status: toSectionStatus("DRAFT"),
                group: null,
                templateSectionId: null,
                isTrashed: false,
              },
            ];

      await tx.gameDesignSection.createMany({ data: sectionsData });

      if (template?.planningItems?.length) {
        const createdSections = await tx.gameDesignSection.findMany({
          where: {
            docId: doc.id,
            templateSectionId: {
              in: sortedSections.map((section) => section.id),
            },
          },
          select: { id: true, templateSectionId: true },
        });
        const sectionMap = new Map<string, string>();
        createdSections.forEach((section) => {
          if (section.templateSectionId) {
            sectionMap.set(section.templateSectionId, section.id);
          }
        });
        for (const item of template.planningItems) {
          const linkedSectionId = item.sectionTemplateId
            ? sectionMap.get(item.sectionTemplateId) ?? null
            : null;
          if (item.type === "EPIC") {
            await tx.epic.create({
              data: {
                projectId: projectIdValue,
                name: item.title,
                description: item.description ?? null,
                gddSectionId: linkedSectionId,
              },
            });
          }
          if (item.type === "TASK") {
            await tx.task.create({
              data: {
                projectId: projectIdValue,
                title: item.title,
                description: item.description ?? null,
                gddSectionId: linkedSectionId,
              },
            });
          }
        }
      }
      return doc;
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
    redirect(
      `/team/${safeTeamSlug}/project/${safeProjectId}/gdd?doc=${created.id}`
    );
  }

  async function updateDoc(formData: FormData) {
    "use server";
    const auth = await requireProjectRole(projectIdValue, "MEMBER");
    if (!auth.ok) return;
    if (!auth.user) return;
    const docId = String(formData.get("docId") ?? "");
    const title = String(formData.get("title") ?? "").trim();
    const sectionsRaw = String(formData.get("sections") ?? "[]");
    const trashRaw = String(formData.get("trashSections") ?? "[]");
    if (!docId) return;

    let sectionsData: Array<{
      id: string;
      title: string;
      body: string;
      level: number;
      order: number;
      required: boolean;
      type: string;
      status: string;
      group?: string | null;
      templateSectionId?: string | null;
      isTrashed?: boolean;
    }> = [];
    let trashData: typeof sectionsData = [];
    try {
      const parsedSections = JSON.parse(sectionsRaw) ?? [];
      const parsedTrash = JSON.parse(trashRaw) ?? [];
      sectionsData = Array.isArray(parsedSections) ? parsedSections : [];
      trashData = Array.isArray(parsedTrash) ? parsedTrash : [];
    } catch {
      sectionsData = [];
      trashData = [];
    }

    await prisma.$transaction(async (tx) => {
      const usedIds = new Set<string>();
      const ensureUniqueId = (value?: string) => {
        let next = value?.trim() || "";
        while (!next || usedIds.has(next)) {
          next =
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `section-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        }
        usedIds.add(next);
        return next;
      };

      await tx.gameDesignDoc.update({
        where: { id: docId },
        data: {
          title: title || "Untitled GDD",
          updatedById: auth.user.id,
        },
      });

      await tx.gameDesignSection.deleteMany({ where: { docId } });

      const orderedSections = sectionsData.map((section, index) => ({
        docId,
        id: ensureUniqueId(section.id),
        title: section.title || "Untitled",
        body: section.body ?? "",
        level: section.level ?? 2,
        order: index,
        required: Boolean(section.required),
        type: toSectionType(section.type),
        status: toSectionStatus(section.status),
        group: section.group ?? null,
        templateSectionId: section.templateSectionId ?? null,
        isTrashed: false,
      }));

      const orderedTrash = trashData.map((section, index) => ({
        docId,
        id: ensureUniqueId(section.id),
        title: section.title || "Untitled",
        body: section.body ?? "",
        level: section.level ?? 2,
        order: orderedSections.length + index,
        required: Boolean(section.required),
        type: toSectionType(section.type),
        status: toSectionStatus(section.status),
        group: section.group ?? null,
        templateSectionId: section.templateSectionId ?? null,
        isTrashed: true,
      }));

      const allSections = [...orderedSections, ...orderedTrash];
      if (allSections.length) {
        await tx.gameDesignSection.createMany({ data: allSections });
      }
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
  }

  async function deleteDoc(formData: FormData) {
    "use server";
    const auth = await requireProjectRole(projectIdValue, "LEAD");
    if (!auth.ok) return;
    const docId = String(formData.get("docId") ?? "");
    if (!docId) return;
    await prisma.gameDesignDoc.delete({ where: { id: docId } });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
    redirect(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
  }

  async function applyTemplate(formData: FormData) {
    "use server";
    const auth = await requireProjectRole(projectIdValue, "LEAD");
    if (!auth.ok) return;
    if (!auth.user) return;
    const docId = String(formData.get("docId") ?? "");
    const templateId = String(formData.get("templateId") ?? "");
    const conflictMode = String(formData.get("conflictMode") ?? "skip");
    if (!docId || !templateId) return;

    const doc = await prisma.gameDesignDoc.findUnique({
      where: { id: docId },
      select: { projectId: true },
    });
    if (!doc || doc.projectId !== projectIdValue) return;

    const template = await prisma.gddTemplate.findFirst({
      where: {
        id: templateId,
        OR: [
          { scope: "SYSTEM" },
          { scope: "TEAM", teamId },
          { scope: "PERSONAL", createdById: auth.user.id },
        ],
      },
      include: {
        groups: true,
        sections: { orderBy: { order: "asc" } },
        planningItems: { orderBy: { order: "asc" } },
      },
    });
    if (!template) return;

    const result = await prisma.$transaction(async (tx) => {
      await tx.gameDesignDoc.update({
        where: { id: docId },
        data: { updatedById: auth.user.id },
      });

      const existingSections = await tx.gameDesignSection.findMany({
        where: { docId, isTrashed: false },
        orderBy: { order: "asc" },
      });

      const existingByTitle = new Map(
        existingSections.map((section) => [
          normalizeSectionTitle(section.title),
          section,
        ])
      );

      const groupMap = new Map<string, { title: string; order: number }>();
      template.groups.forEach((group) => {
        groupMap.set(group.id, { title: group.title, order: group.order });
      });

      const sortedTemplateSections = [...template.sections].sort((a, b) => {
        const groupA = a.groupId ? groupMap.get(a.groupId)?.order ?? 0 : 0;
        const groupB = b.groupId ? groupMap.get(b.groupId)?.order ?? 0 : 0;
        if (groupA !== groupB) return groupA - groupB;
        return a.order - b.order;
      });

      let orderCursor = existingSections.length
        ? existingSections.reduce(
            (max, section) => Math.max(max, section.order),
            0
          ) + 1
        : 0;
      let added = 0;
      let skipped = 0;
      let merged = 0;
      let duplicated = 0;
      const createdSectionMap = new Map<string, string>();

      for (const section of sortedTemplateSections) {
        const match = existingByTitle.get(
          normalizeSectionTitle(section.title)
        );

        if (!match) {
          const createdSection = await tx.gameDesignSection.create({
            data: {
              docId,
              title: section.title,
              body: section.initialContent,
              level: section.level,
              order: orderCursor,
              required: section.required,
              type: section.type,
              status: section.defaultStatus,
              group: section.groupId
                ? groupMap.get(section.groupId)?.title ?? null
                : null,
              templateSectionId: section.id,
              isTrashed: false,
            },
          });
          createdSectionMap.set(section.id, createdSection.id);
          added += 1;
          orderCursor += 1;
          continue;
        }

        if (conflictMode === "duplicate") {
          const createdSection = await tx.gameDesignSection.create({
            data: {
              docId,
              title: `${section.title} (Template)`,
              body: section.initialContent,
              level: section.level,
              order: orderCursor,
              required: section.required,
              type: section.type,
              status: section.defaultStatus,
              group: section.groupId
                ? groupMap.get(section.groupId)?.title ?? null
                : null,
              templateSectionId: section.id,
              isTrashed: false,
            },
          });
          createdSectionMap.set(section.id, createdSection.id);
          duplicated += 1;
          orderCursor += 1;
          continue;
        }

        if (conflictMode === "merge") {
          const append = section.initialContent.trim();
          if (append) {
            await tx.gameDesignSection.update({
              where: { id: match.id },
              data: {
                body: `${match.body.trim()}\n\n${append}`,
                updatedAt: new Date(),
              },
            });
          }
          merged += 1;
          continue;
        }

        skipped += 1;
      }

      if (template.planningItems?.length && createdSectionMap.size) {
        for (const item of template.planningItems) {
          if (item.sectionTemplateId && !createdSectionMap.has(item.sectionTemplateId)) {
            continue;
          }
          const linkedSectionId = item.sectionTemplateId
            ? createdSectionMap.get(item.sectionTemplateId) ?? null
            : null;
          if (item.type === "EPIC") {
            await tx.epic.create({
              data: {
                projectId: projectIdValue,
                name: item.title,
                description: item.description ?? null,
                gddSectionId: linkedSectionId,
              },
            });
          }
          if (item.type === "TASK") {
            await tx.task.create({
              data: {
                projectId: projectIdValue,
                title: item.title,
                description: item.description ?? null,
                gddSectionId: linkedSectionId,
              },
            });
          }
        }
      }

      return { added, skipped, merged, duplicated };
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
    redirect(
      `/team/${safeTeamSlug}/project/${safeProjectId}/gdd?doc=${docId}&added=${result.added}&skipped=${result.skipped}&merged=${result.merged}&duplicated=${result.duplicated}`
    );
  }

  async function saveAsTemplate(formData: FormData) {
    "use server";
    const auth = await requireProjectRole(projectIdValue, "LEAD");
    if (!auth.ok) return;
    if (!auth.user) return;
    const docId = String(formData.get("docId") ?? "");
    const name = String(formData.get("templateName") ?? "").trim();
    const description = String(formData.get("templateDescription") ?? "").trim();
    const tagsRaw = String(formData.get("templateTags") ?? "");
    const scope = String(formData.get("templateScope") ?? "TEAM");
    const scaffoldMode = String(formData.get("scaffoldMode") ?? "keep");
    const requiredIds = formData.getAll("requiredIds").map(String);
    if (!docId || !name) return;

    const doc = await prisma.gameDesignDoc.findUnique({
      where: { id: docId },
      select: { id: true, projectId: true },
    });
    if (!doc || doc.projectId !== projectIdValue) return;

    const sectionsForTemplate = await prisma.gameDesignSection.findMany({
      where: { docId, isTrashed: false },
      orderBy: { order: "asc" },
    });

    const tags = tagsRaw
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const templateSlug = `${slugBase}-${crypto.randomUUID()}`;

    const groupNames: string[] = [];
    sectionsForTemplate.forEach((section) => {
      const groupName = section.group || "CUSTOM";
      if (!groupNames.includes(groupName)) {
        groupNames.push(groupName);
      }
    });

    await prisma.$transaction(async (tx) => {
      const created = await tx.gddTemplate.create({
        data: {
          slug: templateSlug,
          name,
          description: description || null,
          tags,
          version: "1.0",
          scope: scope === "PERSONAL" ? "PERSONAL" : "TEAM",
          teamId: scope === "PERSONAL" ? null : teamId,
          createdById: auth.user.id,
        },
      });

      const groupMap = new Map<string, string>();
      for (const [index, groupName] of groupNames.entries()) {
        const group = await tx.gddTemplateGroup.create({
          data: {
            templateId: created.id,
            title: groupName,
            order: index + 1,
            collapsedByDefault: false,
          },
        });
        groupMap.set(groupName, group.id);
      }

      for (const [index, section] of sectionsForTemplate.entries()) {
        const isRequired = requiredIds.includes(section.id);
        const scaffold =
          scaffoldMode === "empty"
            ? ""
            : scaffoldMode === "clean"
              ? sanitizeScaffold(section.body)
              : section.body;
        await tx.gddTemplateSection.create({
          data: {
            templateId: created.id,
            groupId: groupMap.get(section.group || "CUSTOM") ?? null,
            title: section.title,
            type: section.type,
            order: index + 1,
            level: section.level,
            required: isRequired,
            initialContent: scaffold,
            defaultStatus: section.status,
          },
        });
      }
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
    redirect(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd?doc=${docId}&templateSaved=1`);
  }

  async function deleteTemplate(formData: FormData) {
    "use server";
    const auth = await requireProjectRole(projectIdValue, "LEAD");
    if (!auth.ok) return;
    if (!auth.user) return;
    const templateId = String(formData.get("templateId") ?? "");
    const docId = String(formData.get("docId") ?? "");
    if (!templateId) return;

    const template = await prisma.gddTemplate.findUnique({
      where: { id: templateId },
      select: { id: true, scope: true, teamId: true, createdById: true },
    });
    if (!template) return;
    if (template.scope === "SYSTEM") return;
    if (template.scope === "TEAM" && template.teamId !== teamId) return;
    if (template.scope === "PERSONAL" && template.createdById !== auth.user.id) {
      return;
    }

    await prisma.gddTemplate.delete({ where: { id: templateId } });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
    if (docId) {
      redirect(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd?doc=${docId}`);
    }
    redirect(`/team/${safeTeamSlug}/project/${safeProjectId}/gdd`);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-4">
          <div className="panel p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Documents</h2>
              {canEdit && (
                <span className="text-xs text-muted">New below</span>
              )}
            </div>
            <div className="mt-3 space-y-2 text-sm">
              {docs.length === 0 && (
                <div className="panel-soft px-3 py-2 text-xs text-muted">
                  No GDD yet.
                </div>
              )}
              {docs.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/team/${safeTeamSlug}/project/${safeProjectId}/gdd?doc=${doc.id}`}
                  className={`block rounded-2xl border px-3 py-2 text-sm transition ${
                    selectedDoc?.id === doc.id
                      ? "border-accent-2 bg-[rgba(103,232,249,0.12)] text-foreground"
                      : "border-border text-muted hover:border-accent-2 hover:text-foreground"
                  }`}
                >
                  <div className="font-medium">{doc.title}</div>
                  <div className="text-xs text-muted">
                    Updated {doc.updatedAt.toLocaleDateString("en-US")}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {canEdit && (
            <div className="panel p-4">
              <h2 className="text-sm font-semibold">Create document</h2>
              <form action={createDoc} className="mt-3 space-y-3 text-sm">
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-wide text-muted">
                    Title
                  </label>
                  <input
                    name="title"
                    required
                    placeholder="Game design overview"
                    className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-wide text-muted">
                    Template
                  </label>
                  <select
                    name="templateId"
                    className="select-dark w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                    defaultValue={selectedTemplateId}
                  >
                    {uniqueTemplates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="rounded-full bg-accent px-3 py-2 text-xs font-semibold text-black hover:bg-accent-2"
                >
                  Create GDD
                </button>
              </form>
            </div>
          )}

          <div className="panel p-4">
            <details className="group">
              <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold">
                <span>Templates</span>
                <span className="rounded-full border border-border px-3 py-1 text-[10px] text-muted group-open:hidden">
                  Show
                </span>
                <span className="hidden rounded-full border border-border px-3 py-1 text-[10px] text-muted group-open:inline-flex">
                  Hide
                </span>
              </summary>
              {canTemplate && (
                <form
                  action={deleteTemplate}
                  className="mt-3 space-y-2 text-xs text-muted"
                >
                  {selectedDoc && (
                    <input type="hidden" name="docId" value={selectedDoc.id} />
                  )}
                  <label className="text-[10px] uppercase tracking-[0.3em] text-muted">
                    Delete template
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      name="templateId"
                      className="select-dark w-full rounded-xl border border-border px-3 py-2 text-xs text-foreground outline-none focus:border-rose-300"
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Select template
                      </option>
                      {uniqueTemplates
                        .filter(
                          (template) =>
                            template.scope !== "SYSTEM" &&
                            (template.scope !== "PERSONAL" ||
                              template.createdById === sessionUser.id)
                        )
                        .map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.name}
                          </option>
                        ))}
                    </select>
                    <button
                      type="submit"
                      className="rounded-full border border-rose-300 px-3 py-2 text-[10px] text-rose-200 hover:border-rose-200"
                    >
                      Delete
                    </button>
                  </div>
                </form>
              )}
              <div className="mt-3 space-y-3 text-xs text-muted">
                {uniqueTemplates.map((template) => (
                  <div key={template.id} className="panel-soft px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="text-foreground">{template.name}</div>
                      </div>
                    </div>
                    <div className="text-xs text-muted">
                      {template.description ?? "No description"}
                    </div>
                    <div className="mt-2 space-y-2">
                      {(templatePreview.get(template.id) ?? []).length ? (
                        (templatePreview.get(template.id) ?? []).map(
                          (group, groupIndex) => (
                            <div
                              key={`${template.id}-${group.id}-${groupIndex}`}
                            >
                              <div className="text-[10px] uppercase tracking-[0.3em] text-muted">
                                {group.title}
                              </div>
                              <div className="mt-1 flex flex-wrap gap-2">
                                {group.sections
                                  .slice(0, 4)
                                  .map((section, sectionIndex) => (
                                    <span
                                      key={`${group.id}-${section.id}-${sectionIndex}`}
                                      className="chip"
                                    >
                                      {section.title}
                                      {section.required ? " *" : ""}
                                    </span>
                                  ))}
                                {group.sections.length > 4 && (
                                  <span className="chip">
                                    +{group.sections.length - 4} more
                                  </span>
                                )}
                              </div>
                            </div>
                          )
                        )
                      ) : (
                        <div>
                          <div className="text-[10px] uppercase tracking-[0.3em] text-muted">
                            Sections
                          </div>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {template.sections
                              .slice(0, 4)
                              .map((section, sectionIndex) => (
                                <span
                                  key={`${template.id}-${section.id}-${sectionIndex}`}
                                  className="chip"
                                >
                                  {section.title}
                                  {section.required ? " *" : ""}
                                </span>
                              ))}
                            {template.sections.length > 4 && (
                              <span className="chip">
                                +{template.sections.length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[10px] text-muted">
                * required section
              </div>
            </details>
          </div>
        </aside>

        <section className="panel p-5">
          {selectedDoc ? (
            <div className="space-y-4">
              {(addedCount || skippedCount || mergedCount || duplicatedCount) && (
                <div className="panel-soft px-4 py-3 text-xs text-muted">
                  Template applied. Added {addedCount}, skipped {skippedCount},
                  merged {mergedCount}, duplicated {duplicatedCount}.
                </div>
              )}
              {templateSaved && (
                <div className="panel-soft px-4 py-3 text-xs text-muted">
                  Template saved to your library.
                </div>
              )}
              <div className="panel-soft px-4 py-3">
                <div className="flex items-center justify-between text-sm">
                  <div className="text-foreground">GDD completeness</div>
                  <div className="text-muted">
                    {completeness}% ({completedRequired.length}/
                    {requiredSections.length})
                  </div>
                </div>
                <div className="mt-2 h-2 rounded-full bg-[rgba(245,242,236,0.08)]">
                  <div
                    className="h-2 rounded-full bg-accent-2"
                    style={{ width: `${completeness}%` }}
                  />
                </div>
                {missingSections.length > 0 && (
                  <div className="mt-2 text-xs text-muted">
                    Missing: {missingSections.join(", ")}
                  </div>
                )}
              </div>
              {canTemplate && (
                <div className="flex flex-wrap gap-2">
                  <details className="group panel-soft">
                    <summary className="cursor-pointer rounded-full border border-border px-4 py-2 text-xs text-foreground hover:border-accent-2 hover:text-accent-2">
                      Apply template
                    </summary>
                    <div className="mt-3 w-[min(480px,80vw)] space-y-3 p-4 text-sm">
                      <form action={applyTemplate} className="space-y-3">
                        <input
                          type="hidden"
                          name="docId"
                          value={selectedDoc.id}
                        />
                        <div className="space-y-2">
                          <label className="text-xs uppercase tracking-wide text-muted">
                            Template
                          </label>
                          <select
                            name="templateId"
                            className="select-dark w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                            defaultValue={selectedTemplateId}
                          >
                            {uniqueTemplates.map((template) => (
                              <option key={template.id} value={template.id}>
                                {template.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs uppercase tracking-wide text-muted">
                            Conflicts
                          </label>
                          <select
                            name="conflictMode"
                            className="select-dark w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                            defaultValue="skip"
                          >
                            <option value="skip">Skip</option>
                            <option value="duplicate">Duplicate</option>
                            <option value="merge">Merge scaffold</option>
                          </select>
                        </div>
                        <button
                          type="submit"
                          className="rounded-full border border-border px-3 py-2 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
                        >
                          Apply template
                        </button>
                      </form>
                    </div>
                  </details>
                  <details className="group panel-soft">
                    <summary className="cursor-pointer rounded-full border border-border px-4 py-2 text-xs text-foreground hover:border-accent-2 hover:text-accent-2">
                      Save as template
                    </summary>
                    <div className="mt-3 w-[min(520px,80vw)] space-y-3 p-4 text-sm">
                      <form action={saveAsTemplate} className="space-y-3">
                        <input
                          type="hidden"
                          name="docId"
                          value={selectedDoc.id}
                        />
                        <div className="space-y-2">
                          <label className="text-xs uppercase tracking-wide text-muted">
                            Name
                          </label>
                          <input
                            name="templateName"
                            required
                            placeholder="Studio template"
                            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs uppercase tracking-wide text-muted">
                            Description
                          </label>
                          <input
                            name="templateDescription"
                            placeholder="What this template is for"
                            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs uppercase tracking-wide text-muted">
                            Tags
                          </label>
                          <input
                            name="templateTags"
                            placeholder="core, narrative, prototype"
                            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                          />
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="space-y-2">
                            <label className="text-xs uppercase tracking-wide text-muted">
                              Scope
                            </label>
                            <select
                              name="templateScope"
                              className="select-dark w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                              defaultValue="TEAM"
                            >
                              <option value="TEAM">Team</option>
                              <option value="PERSONAL">Personal</option>
                            </select>
                          </div>
                          <div className="space-y-2">
                            <label className="text-xs uppercase tracking-wide text-muted">
                              Scaffold
                            </label>
                            <select
                              name="scaffoldMode"
                              className="select-dark w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                              defaultValue="keep"
                            >
                              <option value="keep">Keep content</option>
                              <option value="clean">Clean to prompts</option>
                              <option value="empty">Empty</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-wide text-muted">
                            Required sections
                          </div>
                          <div className="mt-2 max-h-32 space-y-2 overflow-auto text-xs text-muted">
                            {sections.map((section) => (
                              <label
                                key={section.id}
                                className="flex items-center gap-2"
                              >
                                <input
                                  type="checkbox"
                                  name="requiredIds"
                                  value={section.id}
                                  defaultChecked={section.required}
                                />
                                <span>{section.title}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                        <button
                          type="submit"
                          className="rounded-full border border-border px-3 py-2 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
                        >
                          Save template
                        </button>
                      </form>
                    </div>
                  </details>
                </div>
              )}
              <GddEditor
                key={selectedDoc.id}
                doc={selectedDoc}
                sections={editorSections}
                trashSections={editorTrashSections}
                canEdit={canEdit}
                canDelete={canDelete}
                onSave={updateDoc}
                onDelete={deleteDoc}
              />
            </div>
          ) : (
            <div className="text-sm text-muted">
              Create a GDD to start documenting your game.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
