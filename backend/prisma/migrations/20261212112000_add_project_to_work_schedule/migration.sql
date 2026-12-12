-- AlterTable
ALTER TABLE "detso_work_schedules" ADD COLUMN "project_id" TEXT;

-- CreateIndex
CREATE INDEX "detso_work_schedules_project_id_idx" ON "detso_work_schedules"("project_id");

-- AddForeignKey
ALTER TABLE "detso_work_schedules" ADD CONSTRAINT "detso_work_schedules_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "detso_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
