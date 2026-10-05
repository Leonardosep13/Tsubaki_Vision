-- ============================================================================
-- Datos sinteticos para las tablas TESTING_*. Reproducible (semilla fija).
-- BORRA el contenido previo de TESTING_UserProfiles y TESTING_Predictions.
--
-- Ajusta los volumenes en la seccion DECLARE. Si el editor de Supabase agota el
-- tiempo, baja v_predictions (p. ej. 50000) y vuelve a ejecutar.
--
-- Patrones plantados (para verificar que cada plantilla los muestra):
--  * Geografico : brote de Sarna en Iztapalapa y Ecatepec de Morelos (hace 70-100 dias);
--                 Melanoma/Carcinoma x2 en estados soleados (Sonora, Baja California,
--                 Baja California Sur, Chihuahua); ciudades pequenas con pocos casos.
--  * Temporal   : volumen creciente en el tiempo; Acne x1.6 de mayo a septiembre;
--                 riesgo de Melanoma/Carcinoma mayor de junio a agosto.
--  * Sintomas   : cada enfermedad con sus sintomas tipicos (35%) y ruido (3%).
--  * Edad       : edad por enfermedad (Acne joven, Carcinoma mayor) y riesgo
--                 correlacionado con la enfermedad.
--  * Revision   : ~10-15% con IsCorrect; la precision varia por enfermedad y SUBE con la confianza
--                 de la CNN (plantilla "Calidad del modelo": calibracion).
--  * Sintomas   : cada enfermedad con sus sintomas tipicos (plantilla "Sintomas x enfermedad").
--  * Edad       : edad media por enfermedad (plantilla "Perfil de edad").
--  * Casos borde: edad 0 (3%), sin sintomas (8%), sintomas en texto libre antiguo (2%),
--                 FueraDeAlcance, PredictedClass/Confidence nulos (8%).
-- Las etiquetas de sintomas deben coincidir con backend/Services/SymptomCatalog.cs.
-- ============================================================================
DO $$
DECLARE
    v_users        int := 300;
    v_predictions  int := 200000;
    v_months       int := 24;
    v_end          timestamptz := now();
    v_start        timestamptz;
BEGIN
    v_start := v_end - make_interval(months => v_months);
    PERFORM setseed(0.42);

    TRUNCATE "TESTING_Predictions", "TESTING_UserProfiles" RESTART IDENTITY;

    -- ── Catalogos de apoyo (se descartan al terminar) ────────────────────────
    CREATE TEMP TABLE seed_locations ON COMMIT DROP AS
    SELECT state, city, weight,
           sum(weight) OVER (ORDER BY ord) AS cum_weight,
           sum(weight) OVER ()             AS total_weight
    FROM (VALUES
        (1,  'Ciudad de México', 'Iztapalapa', 6.0), (2, 'Ciudad de México', 'Gustavo A. Madero', 4.0),
        (3,  'Ciudad de México', 'Coyoacán', 3.0),   (4, 'Ciudad de México', 'Cuauhtémoc', 3.0),
        (5,  'Ciudad de México', 'Tlalpan', 2.0),
        (6,  'Jalisco', 'Guadalajara', 5.0),         (7, 'Jalisco', 'Zapopan', 5.0),
        (8,  'Jalisco', 'San Pedro Tlaquepaque', 2.0), (9, 'Jalisco', 'Puerto Vallarta', 1.0),
        (10, 'Nuevo León', 'Monterrey', 5.0),        (11, 'Nuevo León', 'San Nicolás de los Garza', 2.0),
        (12, 'Nuevo León', 'Guadalupe', 2.0),        (13, 'Nuevo León', 'Apodaca', 1.5),
        (14, 'México', 'Ecatepec de Morelos', 4.0),  (15, 'México', 'Nezahualcóyotl', 3.0),
        (16, 'México', 'Toluca', 3.0),               (17, 'México', 'Naucalpan de Juárez', 2.0),
        (18, 'Puebla', 'Puebla', 4.0),               (19, 'Puebla', 'Tehuacán', 1.0),
        (20, 'Guanajuato', 'León', 4.0),             (21, 'Guanajuato', 'Irapuato', 1.5),
        (22, 'Guanajuato', 'Celaya', 1.5),
        (23, 'Veracruz de Ignacio de la Llave', 'Veracruz', 2.0),
        (24, 'Veracruz de Ignacio de la Llave', 'Xalapa', 2.0),
        (25, 'Veracruz de Ignacio de la Llave', 'Coatzacoalcos', 1.0),
        (26, 'Yucatán', 'Mérida', 3.0),
        (27, 'Quintana Roo', 'Benito Juárez', 3.0),  (28, 'Quintana Roo', 'Playa del Carmen', 1.0),
        (29, 'Quintana Roo', 'Cozumel', 0.3),
        (30, 'Sonora', 'Hermosillo', 2.0),           (31, 'Sonora', 'Cajeme', 1.0),
        (32, 'Baja California', 'Tijuana', 4.0),     (33, 'Baja California', 'Mexicali', 2.0),
        (34, 'Chihuahua', 'Juárez', 3.0),            (35, 'Chihuahua', 'Chihuahua', 2.0),
        (36, 'Sinaloa', 'Culiacán', 2.0),            (37, 'Sinaloa', 'Mazatlán', 1.5),
        (38, 'Oaxaca', 'Oaxaca de Juárez', 1.5),     (39, 'Chiapas', 'Tuxtla Gutiérrez', 1.5),
        (40, 'Michoacán de Ocampo', 'Morelia', 2.0), (41, 'Querétaro', 'Querétaro', 3.0),
        (42, 'San Luis Potosí', 'San Luis Potosí', 2.0),
        (43, 'Coahuila de Zaragoza', 'Saltillo', 2.0), (44, 'Coahuila de Zaragoza', 'Torreón', 2.0),
        (45, 'Tamaulipas', 'Reynosa', 1.5),          (46, 'Tamaulipas', 'Matamoros', 1.0),
        (47, 'Aguascalientes', 'Aguascalientes', 1.5),
        (48, 'Baja California Sur', 'La Paz', 0.8),  (49, 'Baja California Sur', 'Los Cabos', 0.5),
        (50, 'Tabasco', 'Centro', 1.5),              (51, 'Guerrero', 'Acapulco de Juárez', 1.0),
        (52, 'Hidalgo', 'Pachuca de Soto', 1.0),     (53, 'Morelos', 'Cuernavaca', 1.0),
        (54, 'Durango', 'Durango', 1.0),             (55, 'Zacatecas', 'Zacatecas', 0.5),
        (56, 'Nayarit', 'Tepic', 0.5),               (57, 'Colima', 'Colima', 0.3),
        (58, 'Campeche', 'Campeche', 0.3),           (59, 'Tlaxcala', 'Tlaxcala', 0.3)
    ) AS t(ord, state, city, weight);

    CREATE TEMP TABLE seed_symptoms ON COMMIT DROP AS
    SELECT * FROM (VALUES
        (1,  'Granos o espinillas', 'Acne'), (2, 'Puntos negros o blancos', 'Acne'),
        (3,  'Pústulas con pus', 'Acne'), (4, 'Nódulos o quistes dolorosos', 'Acne'),
        (5,  'Piel grasosa', 'Acne'), (6, 'Cicatrices o marcas de granos', 'Acne'),
        (7,  'Llaga que no cicatriza', 'CarcinomasEpidermicos'), (8, 'Bulto rojo o firme', 'CarcinomasEpidermicos'),
        (9,  'Lesión escamosa o con costra', 'CarcinomasEpidermicos'),
        (10, 'Superficie áspera o verrugosa', 'CarcinomasEpidermicos'),
        (11, 'Dolor o sensibilidad en la lesión', 'CarcinomasEpidermicos'),
        (12, 'Mancha o lunar pigmentado', 'Lunar'), (13, 'Lunar elevado o abultado', 'Lunar'),
        (14, 'Lunar de aparición reciente', 'Lunar'),
        (15, 'Forma asimétrica', 'Melanoma'), (16, 'Bordes irregulares', 'Melanoma'),
        (17, 'Varios colores en la lesión', 'Melanoma'), (18, 'Diámetro mayor a 6 mm', 'Melanoma'),
        (19, 'Cambio de tamaño o color', 'Melanoma'), (20, 'Sangrado o ulceración', 'Melanoma'),
        (21, 'Picazón intensa', 'Sarna'), (22, 'Picazón que empeora de noche', 'Sarna'),
        (23, 'Erupción de pequeños granitos', 'Sarna'), (24, 'Líneas o surcos en la piel', 'Sarna'),
        (25, 'Lesiones entre dedos o muñecas', 'Sarna'),
        (26, 'Contacto con personas con síntomas similares', 'Sarna')
    ) AS t(ord, name, disease);

    -- Por enfermedad: edad media/desv., riesgo medio, precision de la CNN revisada por un profesional.
    CREATE TEMP TABLE seed_diseases ON COMMIT DROP AS
    SELECT * FROM (VALUES
        ('Acne',                  19.0,  5.0, 0.25, 0.88),
        ('Lunar',                 35.0, 12.0, 0.20, 0.80),
        ('Sarna',                 30.0, 15.0, 0.35, 0.75),
        ('CarcinomasEpidermicos', 62.0, 10.0, 0.70, 0.70),
        ('Melanoma',              52.0, 14.0, 0.85, 0.65),
        ('FueraDeAlcance',        40.0, 18.0, 0.40, 0.50)
    ) AS t(disease, age_mean, age_sd, danger_mean, accuracy);

    CREATE TEMP TABLE seed_zones ON COMMIT DROP AS
    SELECT disease, zone, weight,
           sum(weight) OVER (PARTITION BY disease ORDER BY ord) AS cum_weight,
           sum(weight) OVER (PARTITION BY disease)              AS total_weight
    FROM (VALUES
        ('Acne', 1, 'rostro', 0.60), ('Acne', 2, 'torso', 0.20), ('Acne', 3, 'cuello', 0.08),
        ('Acne', 4, 'brazos', 0.06), ('Acne', 5, 'piernas', 0.02), ('Acne', 6, 'otra', 0.04),
        ('Lunar', 1, 'torso', 0.30), ('Lunar', 2, 'brazos', 0.20), ('Lunar', 3, 'rostro', 0.15),
        ('Lunar', 4, 'piernas', 0.15), ('Lunar', 5, 'cuello', 0.10), ('Lunar', 6, 'otra', 0.10),
        ('Sarna', 1, 'brazos', 0.30), ('Sarna', 2, 'torso', 0.25), ('Sarna', 3, 'piernas', 0.20),
        ('Sarna', 4, 'otra', 0.15), ('Sarna', 5, 'cuello', 0.05), ('Sarna', 6, 'rostro', 0.05),
        ('CarcinomasEpidermicos', 1, 'rostro', 0.45), ('CarcinomasEpidermicos', 2, 'cuello', 0.20),
        ('CarcinomasEpidermicos', 3, 'brazos', 0.20), ('CarcinomasEpidermicos', 4, 'torso', 0.08),
        ('CarcinomasEpidermicos', 5, 'piernas', 0.02), ('CarcinomasEpidermicos', 6, 'otra', 0.05),
        ('Melanoma', 1, 'torso', 0.30), ('Melanoma', 2, 'piernas', 0.30), ('Melanoma', 3, 'brazos', 0.20),
        ('Melanoma', 4, 'rostro', 0.10), ('Melanoma', 5, 'cuello', 0.05), ('Melanoma', 6, 'otra', 0.05),
        ('FueraDeAlcance', 1, 'rostro', 0.18), ('FueraDeAlcance', 2, 'cuello', 0.12),
        ('FueraDeAlcance', 3, 'torso', 0.20), ('FueraDeAlcance', 4, 'brazos', 0.18),
        ('FueraDeAlcance', 5, 'piernas', 0.17), ('FueraDeAlcance', 6, 'otra', 0.15)
    ) AS t(disease, ord, zone, weight);

    -- ── Usuarios ficticios ───────────────────────────────────────────────────
    INSERT INTO "TESTING_UserProfiles"
        ("Email", "Name", "LastName", "Age", "ProfilePicture", "Role", "State", "City", "AuthUserId", "CreatedAt", "UpdatedAt")
    SELECT 'seed+' || rnd.g || '@example.test', 'Seed', 'Usuario ' || rnd.g,
           15 + floor(rnd.r_age * 65)::int, '', 'user', loc.state, loc.city, gen_random_uuid(),
           v_start + (v_end - v_start) * 0.1 * rnd.r_t, v_start + (v_end - v_start) * 0.1 * rnd.r_t
    FROM (
        -- Los aleatorios van en la lista de seleccion de la subconsulta (no en un LATERAL
        -- independiente de la fila, que Postgres evaluaria una sola vez).
        SELECT g, random() AS r_loc, random() AS r_age, random() AS r_t
        FROM generate_series(1, v_users) AS g
        OFFSET 0
    ) AS rnd
    CROSS JOIN LATERAL (
        SELECT l.state, l.city FROM seed_locations l
        WHERE l.cum_weight >= rnd.r_loc * l.total_weight
        ORDER BY l.cum_weight LIMIT 1
    ) AS loc;

    -- ── Predicciones ─────────────────────────────────────────────────────────
    INSERT INTO "TESTING_Predictions"
        ("SkinDisease", "ImageUrl", "AiFeedback", "PercentDangerLevel", "Zone", "State", "City", "Symptoms",
         "AdditionalInfo", "Age", "CreatedAt", "UpdatedAt", "UserProfileId", "IsCorrect", "PredictedClass", "Confidence")
    WITH rnd AS MATERIALIZED (
        -- Un conjunto de aleatorios por fila (ver nota en la insercion de usuarios).
        SELECT g,
               random() AS r_t, random() AS r_loc, random() AS r_user, random() AS r_dis,
               random() AS r_zone, random() AS r_zero_age, random() AS r_sym, random() AS r_empty_sym,
               random() AS r_rev, random() AS r_cor, random() AS r_cnn_null, random() AS r_cnn,
               random() AS r_cnn_class, random() AS r_conf, random() AS r_note,
               sqrt(-2 * ln(1 - random())) * cos(2 * pi() * random()) AS n_age,
               sqrt(-2 * ln(1 - random())) * cos(2 * pi() * random()) AS n_danger
        FROM generate_series(1, v_predictions) AS g
    ),
    base AS MATERIALIZED (
        SELECT rnd.*,
               -- raiz cuadrada: la densidad crece linealmente hacia el presente
               v_start + (v_end - v_start) * sqrt(rnd.r_t) AS created_at,
               1 + floor(rnd.r_user * v_users)::int        AS user_id,
               loc.state, loc.city
        FROM rnd
        CROSS JOIN LATERAL (
            SELECT l.state, l.city FROM seed_locations l
            WHERE l.cum_weight >= rnd.r_loc * l.total_weight
            ORDER BY l.cum_weight LIMIT 1
        ) AS loc
    ),
    diseased AS MATERIALIZED (
        SELECT b.*, d.disease
        FROM base b
        CROSS JOIN LATERAL (
            SELECT c.disease FROM (
                SELECT w.disease,
                       sum(w.w) OVER (ORDER BY w.ord) AS cum, sum(w.w) OVER () AS tot
                FROM (VALUES
                    (1, 'Acne', 0.34 * CASE WHEN extract(month FROM b.created_at) BETWEEN 5 AND 9 THEN 1.6 ELSE 1.0 END),
                    (2, 'Lunar', 0.22),
                    (3, 'Sarna', 0.14 * CASE WHEN b.city IN ('Iztapalapa', 'Ecatepec de Morelos')
                                              AND b.created_at BETWEEN v_end - interval '100 days' AND v_end - interval '70 days'
                                         THEN 6.0 ELSE 1.0 END),
                    (4, 'CarcinomasEpidermicos', 0.10 * CASE WHEN b.state IN ('Sonora', 'Baja California', 'Baja California Sur', 'Chihuahua') THEN 2.0 ELSE 1.0 END),
                    (5, 'Melanoma', 0.08 * CASE WHEN b.state IN ('Sonora', 'Baja California', 'Baja California Sur', 'Chihuahua') THEN 2.0 ELSE 1.0 END),
                    (6, 'FueraDeAlcance', 0.12)
                ) AS w(ord, disease, w)
            ) c
            WHERE c.cum >= b.r_dis * c.tot
            ORDER BY c.cum LIMIT 1
        ) d
    ),
    shaped AS MATERIALIZED (
        SELECT x.*, p.age_mean, p.age_sd, p.danger_mean, p.accuracy,
               z.zone,
               (SELECT string_agg(s.name, ', ' ORDER BY s.ord) FROM seed_symptoms s
                WHERE random() < CASE WHEN s.disease = x.disease THEN 0.35
                                      WHEN x.disease = 'FueraDeAlcance' THEN 0.08
                                      ELSE 0.03 END) AS symptoms
        FROM diseased x
        JOIN seed_diseases p ON p.disease = x.disease
        CROSS JOIN LATERAL (
            SELECT sz.zone FROM seed_zones sz
            WHERE sz.disease = x.disease AND sz.cum_weight >= x.r_zone * sz.total_weight
            ORDER BY sz.cum_weight LIMIT 1
        ) z
    ),
    scored AS MATERIALIZED (
        SELECT s.*,
               round(least(0.99, greatest(0.01,
                   s.danger_mean
                   + CASE WHEN s.disease IN ('Melanoma', 'CarcinomasEpidermicos')
                               AND extract(month FROM s.created_at) BETWEEN 6 AND 8 THEN 0.06 ELSE 0 END
                   + 0.12 * s.n_danger))::numeric, 4) AS danger,
               CASE WHEN s.r_zero_age < 0.03 THEN 0
                    ELSE greatest(1, least(100, round(s.age_mean + s.age_sd * s.n_age)))::int END AS age,
               CASE WHEN s.r_cnn_null < 0.08 THEN NULL
                    WHEN s.disease <> 'FueraDeAlcance' AND s.r_cnn < 0.85 THEN s.disease
                    ELSE (ARRAY['Acne', 'CarcinomasEpidermicos', 'Lunar', 'Melanoma', 'Sarna'])[1 + floor(s.r_cnn_class * 5)::int]
               END AS predicted_class
        FROM shaped s
    ),
    cnn AS MATERIALIZED (
        SELECT sc.*,
               CASE WHEN sc.predicted_class IS NULL THEN NULL
                    WHEN sc.predicted_class = sc.disease THEN round(least(0.9999, 0.55 + 0.44 * power(sc.r_conf, 0.6))::numeric, 4)
                    ELSE round((0.35 + 0.35 * sc.r_conf)::numeric, 4) END AS conf
        FROM scored sc
    )
    SELECT sc.disease, 'seed/placeholder.jpg', 'Dato sintético para pruebas.', sc.danger, sc.zone, sc.state, sc.city,
           CASE WHEN sc.r_empty_sym < 0.08 THEN ''
                WHEN sc.r_empty_sym < 0.10 THEN (ARRAY['me pica mucho', 'mancha rara', 'duele al tocar'])[1 + floor(sc.r_sym * 3)::int]
                ELSE COALESCE(sc.symptoms, '') END,
           CASE WHEN sc.r_note < 0.10 THEN 'Dato de prueba' ELSE '' END,
           sc.age, sc.created_at,
           sc.created_at,
           sc.user_id,
           -- Mas probable que revisen los casos de mayor riesgo y los que ya tienen tiempo.
           CASE WHEN sc.r_rev < (0.05 + 0.25 * sc.danger) * CASE WHEN sc.created_at > v_end - interval '30 days' THEN 0.2 ELSE 1 END
                -- La probabilidad de acierto sube con la confianza de la CNN (calibracion plantada).
                THEN sc.r_cor < least(0.97, greatest(0.05, sc.accuracy + CASE WHEN sc.conf IS NULL THEN 0 ELSE 0.5 * (sc.conf - 0.7) END)) END,
           sc.predicted_class,
           sc.conf
    FROM cnn sc;

    -- La revision ocurre despues de la prediccion.
    UPDATE "TESTING_Predictions"
    SET "UpdatedAt" = least(v_end, "CreatedAt" + random() * interval '30 days')
    WHERE "IsCorrect" IS NOT NULL;

    ANALYZE "TESTING_UserProfiles";
    ANALYZE "TESTING_Predictions";

    RAISE NOTICE 'TESTING_UserProfiles: % filas, TESTING_Predictions: % filas',
        (SELECT count(*) FROM "TESTING_UserProfiles"), (SELECT count(*) FROM "TESTING_Predictions");
END $$;
