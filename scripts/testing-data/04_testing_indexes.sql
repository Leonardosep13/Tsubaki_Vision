-- OPCIONAL: indices para consultas analiticas, solo sobre las tablas de prueba.
-- Ejecutalo antes y despues de medir latencias para comparar el efecto.
-- Si ayudan, hay que agregarlos tambien a las tablas reales con una migracion de EF.
CREATE INDEX IF NOT EXISTS "IX_TESTING_Predictions_CreatedAt"   ON "TESTING_Predictions" ("CreatedAt");
CREATE INDEX IF NOT EXISTS "IX_TESTING_Predictions_SkinDisease" ON "TESTING_Predictions" ("SkinDisease");
CREATE INDEX IF NOT EXISTS "IX_TESTING_Predictions_State_City"  ON "TESTING_Predictions" ("State", "City");
ANALYZE "TESTING_Predictions";
