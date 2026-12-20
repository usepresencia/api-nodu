-- Renomeia o papel admin para owner (Proprietário) sem mexer nos perfis já gravados.
ALTER TYPE "Role" RENAME VALUE 'admin' TO 'owner';
