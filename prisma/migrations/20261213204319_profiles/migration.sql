-- CreateEnum
CREATE TYPE "Role" AS ENUM ('admin', 'sales', 'strategy', 'performance');

-- CreateEnum
CREATE TYPE "Screen" AS ENUM ('sales', 'operations', 'traffic', 'financial', 'dashboards');

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "auth_sub" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roles" "Role"[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "archived_at" TIMESTAMP(3),
    "hidden_screens" "Screen"[],
    "restrict_clients" BOOLEAN NOT NULL DEFAULT false,
    "allowed_client_ids" UUID[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_auth_sub_key" ON "profiles"("auth_sub");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_email_key" ON "profiles"("email");
