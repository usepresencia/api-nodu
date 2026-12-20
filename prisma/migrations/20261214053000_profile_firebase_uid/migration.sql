-- AlterTable
ALTER TABLE "profiles" ADD COLUMN     "firebase_uid" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "profiles_firebase_uid_key" ON "profiles"("firebase_uid");
