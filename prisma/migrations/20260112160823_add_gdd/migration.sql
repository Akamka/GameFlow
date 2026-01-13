-- CreateTable
CREATE TABLE "GameDesignDoc" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameDesignDoc_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameDesignDoc_projectId_idx" ON "GameDesignDoc"("projectId");

-- CreateIndex
CREATE INDEX "GameDesignDoc_createdById_idx" ON "GameDesignDoc"("createdById");

-- AddForeignKey
ALTER TABLE "GameDesignDoc" ADD CONSTRAINT "GameDesignDoc_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameDesignDoc" ADD CONSTRAINT "GameDesignDoc_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameDesignDoc" ADD CONSTRAINT "GameDesignDoc_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
