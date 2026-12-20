-- nodu:destrutiva-aprovada Remoção de identidade Firebase sem consumidor aprovada na M01.8.
DROP INDEX "profiles_workspace_id_firebase_uid_key";
-- nodu:destrutiva-aprovada Remoção de identidade Firebase sem consumidor aprovada na M01.8.
ALTER TABLE "profiles" DROP COLUMN "firebase_uid";
