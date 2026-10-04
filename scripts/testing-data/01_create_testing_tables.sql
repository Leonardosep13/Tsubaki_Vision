-- ============================================================================
-- Tablas de prueba: copias exactas de "UserProfiles" y "Predictions" con el
-- prefijo TESTING_. NO tocan las tablas reales.
--
-- Uso: ejecutar en el SQL Editor de Supabase (o con psql), en este orden:
--   01_create_testing_tables.sql  → crea las tablas        (idempotente)
--   02_seed_testing_data.sql      → las llena con datos sinteticos
--   04_testing_indexes.sql        → (opcional) indices para comparar latencias
--   03_drop_testing_tables.sql    → las elimina cuando termines
--
-- Para que el backend las lea, define en backend/.env:
--   PREDICTION_DATA_TABLE_PREFIX=TESTING_
-- (solo afecta a /api/admin/prediction-data; el login y los usuarios siguen
--  usando las tablas reales). Dejalo vacio en produccion.
-- ============================================================================

-- LIKE ... INCLUDING ALL copia columnas, identidad, defaults, checks e indices.
CREATE TABLE IF NOT EXISTS "TESTING_UserProfiles" (LIKE "UserProfiles" INCLUDING ALL);
CREATE TABLE IF NOT EXISTS "TESTING_Predictions"  (LIKE "Predictions"  INCLUDING ALL);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'FK_TESTING_Predictions_TESTING_UserProfiles_UserProfileId'
    ) THEN
        ALTER TABLE "TESTING_Predictions"
            ADD CONSTRAINT "FK_TESTING_Predictions_TESTING_UserProfiles_UserProfileId"
            FOREIGN KEY ("UserProfileId") REFERENCES "TESTING_UserProfiles" ("UserProfileId")
            ON DELETE CASCADE;
    END IF;
END $$;

-- Supabase expone el esquema public por la API de datos; sin RLS cualquiera con
-- la anon key podria leer o escribir estas tablas. Sin politicas = acceso denegado
-- por la API. El backend se conecta como rol propietario y no se ve afectado.
ALTER TABLE "TESTING_UserProfiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TESTING_Predictions"  ENABLE ROW LEVEL SECURITY;
