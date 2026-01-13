-- CreateEnum
CREATE TYPE "GddTemplateScope" AS ENUM ('SYSTEM', 'TEAM', 'PERSONAL');

-- CreateEnum
CREATE TYPE "GddSectionType" AS ENUM ('GAMEPLAY', 'SYSTEM', 'UX', 'NARRATIVE', 'TECH', 'BALANCE', 'CONTENT', 'PRODUCTION', 'OTHER');

-- CreateEnum
CREATE TYPE "GddSectionStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'FINAL');

-- CreateEnum
CREATE TYPE "GddPlanningItemType" AS ENUM ('EPIC', 'TASK');

-- AlterTable
ALTER TABLE "Epic" ADD COLUMN     "gddSectionId" TEXT;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "gddSectionId" TEXT;

-- CreateTable
CREATE TABLE "GameDesignSection" (
    "id" TEXT NOT NULL,
    "docId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "level" INTEGER NOT NULL DEFAULT 2,
    "order" INTEGER NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "type" "GddSectionType" NOT NULL DEFAULT 'OTHER',
    "status" "GddSectionStatus" NOT NULL DEFAULT 'DRAFT',
    "group" TEXT,
    "ownerId" TEXT,
    "templateSectionId" TEXT,
    "isTrashed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameDesignSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GddTemplate" (
    "id" TEXT NOT NULL,
    "teamId" TEXT,
    "scope" "GddTemplateScope" NOT NULL DEFAULT 'TEAM',
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "version" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GddTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GddTemplateGroup" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "collapsedByDefault" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "GddTemplateGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GddTemplateSection" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "groupId" TEXT,
    "title" TEXT NOT NULL,
    "type" "GddSectionType" NOT NULL DEFAULT 'OTHER',
    "order" INTEGER NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 2,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "initialContent" TEXT NOT NULL DEFAULT '',
    "defaultStatus" "GddSectionStatus" NOT NULL DEFAULT 'DRAFT',
    "defaultOwnerId" TEXT,

    CONSTRAINT "GddTemplateSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GddTemplateSectionLink" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "fromSectionId" TEXT NOT NULL,
    "toSectionId" TEXT NOT NULL,
    "linkType" TEXT NOT NULL,

    CONSTRAINT "GddTemplateSectionLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GddTemplatePlanningItem" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "sectionTemplateId" TEXT,
    "type" "GddPlanningItemType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL,

    CONSTRAINT "GddTemplatePlanningItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameDesignSection_docId_idx" ON "GameDesignSection"("docId");

-- CreateIndex
CREATE INDEX "GameDesignSection_isTrashed_idx" ON "GameDesignSection"("isTrashed");

-- CreateIndex
CREATE UNIQUE INDEX "GddTemplate_slug_key" ON "GddTemplate"("slug");

-- CreateIndex
CREATE INDEX "GddTemplate_teamId_idx" ON "GddTemplate"("teamId");

-- CreateIndex
CREATE INDEX "GddTemplate_scope_idx" ON "GddTemplate"("scope");

-- CreateIndex
CREATE INDEX "GddTemplate_createdById_idx" ON "GddTemplate"("createdById");

-- CreateIndex
CREATE INDEX "GddTemplateGroup_templateId_idx" ON "GddTemplateGroup"("templateId");

-- CreateIndex
CREATE INDEX "GddTemplateSection_templateId_idx" ON "GddTemplateSection"("templateId");

-- CreateIndex
CREATE INDEX "GddTemplateSection_groupId_idx" ON "GddTemplateSection"("groupId");

-- CreateIndex
CREATE INDEX "GddTemplateSectionLink_templateId_idx" ON "GddTemplateSectionLink"("templateId");

-- CreateIndex
CREATE INDEX "GddTemplatePlanningItem_templateId_idx" ON "GddTemplatePlanningItem"("templateId");

-- CreateIndex
CREATE INDEX "Epic_gddSectionId_idx" ON "Epic"("gddSectionId");

-- CreateIndex
CREATE INDEX "Task_gddSectionId_idx" ON "Task"("gddSectionId");

-- AddForeignKey
ALTER TABLE "Epic" ADD CONSTRAINT "Epic_gddSectionId_fkey" FOREIGN KEY ("gddSectionId") REFERENCES "GameDesignSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_gddSectionId_fkey" FOREIGN KEY ("gddSectionId") REFERENCES "GameDesignSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameDesignSection" ADD CONSTRAINT "GameDesignSection_docId_fkey" FOREIGN KEY ("docId") REFERENCES "GameDesignDoc"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameDesignSection" ADD CONSTRAINT "GameDesignSection_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplate" ADD CONSTRAINT "GddTemplate_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplate" ADD CONSTRAINT "GddTemplate_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplateGroup" ADD CONSTRAINT "GddTemplateGroup_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "GddTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplateSection" ADD CONSTRAINT "GddTemplateSection_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "GddTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplateSection" ADD CONSTRAINT "GddTemplateSection_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "GddTemplateGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplateSectionLink" ADD CONSTRAINT "GddTemplateSectionLink_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "GddTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplateSectionLink" ADD CONSTRAINT "GddTemplateSectionLink_fromSectionId_fkey" FOREIGN KEY ("fromSectionId") REFERENCES "GddTemplateSection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplateSectionLink" ADD CONSTRAINT "GddTemplateSectionLink_toSectionId_fkey" FOREIGN KEY ("toSectionId") REFERENCES "GddTemplateSection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplatePlanningItem" ADD CONSTRAINT "GddTemplatePlanningItem_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "GddTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GddTemplatePlanningItem" ADD CONSTRAINT "GddTemplatePlanningItem_sectionTemplateId_fkey" FOREIGN KEY ("sectionTemplateId") REFERENCES "GddTemplateSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
