-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "detso_ticket_history_images" (
    "id" TEXT NOT NULL,
    "history_id" TEXT NOT NULL,
    "image_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "detso_ticket_history_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detso_projects" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "created_by" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "ProjectStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "detso_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detso_project_photos" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "photo_url" TEXT NOT NULL,
    "uploaded_by" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "detso_project_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "detso_ticket_history_images_history_id_idx" ON "detso_ticket_history_images"("history_id");

-- CreateIndex
CREATE INDEX "detso_projects_tenant_id_idx" ON "detso_projects"("tenant_id");

-- CreateIndex
CREATE INDEX "detso_projects_status_idx" ON "detso_projects"("status");

-- CreateIndex
CREATE INDEX "detso_projects_deleted_at_idx" ON "detso_projects"("deleted_at");

-- CreateIndex
CREATE INDEX "detso_project_photos_project_id_idx" ON "detso_project_photos"("project_id");

-- AddForeignKey
ALTER TABLE "detso_ticket_history_images" ADD CONSTRAINT "detso_ticket_history_images_history_id_fkey" FOREIGN KEY ("history_id") REFERENCES "detso_ticket_history"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detso_projects" ADD CONSTRAINT "detso_projects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "detso_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detso_projects" ADD CONSTRAINT "detso_projects_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "detso_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detso_project_photos" ADD CONSTRAINT "detso_project_photos_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "detso_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detso_project_photos" ADD CONSTRAINT "detso_project_photos_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "detso_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
