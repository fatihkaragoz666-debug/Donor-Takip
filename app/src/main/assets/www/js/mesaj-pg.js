/* Donör Takip – mesajlaşmanın veritabanı (MSJPG, 1.0.134). Ayrıntı: docs/mesajlasma.md.
 *
 * Mesajlar kaynağın şemasından (dt) AYRI bir şemadadır: dt_mesaj. Ana kaynak yeniden kurulunca (dt → dt_eski_…) yazışmalara dokunulmaz.
 *   dt_mesaj.konu         konunun birimleri (kimin göreceği buradan belirlenir)
 *   dt_mesaj.olay         değişmez olay günlüğü (js/mesaj.js); satır değiştirilemez, silinemez
 *   dt_mesaj.yetki_birim  kullanıcı → birim. tur 'vt': veritabanı kullanıcısı · 'web': web sunucusunun kimliğini doğruladığı kişi (adıyla)
 * Uygulama rollerinin tablolara yetkisi yoktur; yalnız işlevleri çağırır. Kim olduğu oturumdan okunur, istemcinin sözüne bakılmaz:
 *   dt_mesaj.birimlerim()           oturumdaki kullanıcının birimleri (yetki_birim, dt.yetki_bolge, Koordinasyon rolleri)
 *   dt_mesaj.gonder(jsonb)          olayları ekler → olay başına numara ya da ret nedeni. Yeniden gönderilen olay bir kez yazılır
 *   dt_mesaj.al(imleç, sınır)       kullanıcının birimlerinin gördüğü, imleçten sonraki olaylar
 *   dt_mesaj.web_ben / web_gonder / web_al / son   yalnız dt_web rolü: web sunucusu, kimliğini doğruladığı kişi adına çağırır
 * Numaralar yazılış sırasındadır: ekleme tek sıradan geçer (danışma kilidi); küçük numaralı olay sonradan görünüp atlanamaz.
 * Kurallar js/mesaj.js › MSJ.dogrula ile aynıdır, veritabanında yeniden denetlenir. Betik yeniden çalıştırılabilir. */
(function (root) {
  'use strict';
  var MP = {}, S = function (v) { return v == null ? '' : String(v); };
  MP.SURUM = 1; MP.SEMA = 'dt_mesaj';
  var ROLLER = ['dt_koordinasyon', 'dt_eslesme', 'dt_mihmandarlik', 'dt_mali', 'dt_bolge'];
  // yazı değeri: içinde geçmeyen bir etiketle dolar tırnağı
  var q = function (s) { s = S(s); var t = 'm'; while (s.indexOf('$' + t) >= 0) t += 'x'; return '$' + t + '$' + s + '$' + t + '$'; };
  MP.yazi = q;

  MP.sql = function () {
    var B = 'LANGUAGE plpgsql', G = ' SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$';
    return [
      'CREATE SCHEMA IF NOT EXISTS dt_mesaj;',
      "COMMENT ON SCHEMA dt_mesaj IS 'Donör Takip mesajlaşması: bölgeler ve Koordinasyon birimleri arasında sürece bağlı yazışma (docs/mesajlasma.md)';",
      'CREATE TABLE IF NOT EXISTS dt_mesaj.surum (surum integer PRIMARY KEY, zaman timestamptz NOT NULL DEFAULT clock_timestamp(), kuran text NOT NULL DEFAULT session_user);',
      "CREATE TABLE IF NOT EXISTS dt_mesaj.konu (\n  konu_id text PRIMARY KEY,\n  tur text NOT NULL CHECK (tur IN ('konu', 'duyuru')),\n  birimler text[] NOT NULL,\n  acan_birim text NOT NULL,\n  acan_kisi text NOT NULL,\n  zaman timestamptz NOT NULL DEFAULT clock_timestamp()\n);",
      'CREATE INDEX IF NOT EXISTS konu_birim ON dt_mesaj.konu USING gin (birimler);',
      "CREATE TABLE IF NOT EXISTS dt_mesaj.olay (\n  olay_no bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  olay_id text NOT NULL UNIQUE,\n  konu_id text NOT NULL REFERENCES dt_mesaj.konu (konu_id),\n  tip text NOT NULL,\n  birim text NOT NULL,\n  kisi text NOT NULL,\n  zaman timestamptz NOT NULL,\n  alindi timestamptz NOT NULL DEFAULT clock_timestamp(),\n  kullanici text NOT NULL DEFAULT session_user,\n  g jsonb NOT NULL\n);",
      'CREATE INDEX IF NOT EXISTS olay_konu ON dt_mesaj.olay (konu_id, olay_no);',
      "CREATE TABLE IF NOT EXISTS dt_mesaj.yetki_birim (\n  tur text NOT NULL CHECK (tur IN ('vt', 'web')),\n  kullanici text NOT NULL,\n  birim text NOT NULL CHECK (birim ~ '^(B:[A-Z]{3}|K:(es|mih|mali))$'),\n  ad text NOT NULL DEFAULT '' CHECK (char_length(ad) <= 80),\n  PRIMARY KEY (tur, kullanici, birim)\n);",
      "COMMENT ON TABLE dt_mesaj.yetki_birim IS 'Kullanıcının adına yazıp okuyabildiği birimler. Örnek: INSERT INTO dt_mesaj.yetki_birim VALUES (''web'', ''ayse@kurum'', ''B:OAN'', ''AYŞE ÖRNEK'');';",
      // değişmezlik: düzeltme ve silme yoktur; saklama süresi dolan yazışmayı yalnız şemanın sahibi dt_mesaj.temizle ile siler
      'CREATE OR REPLACE FUNCTION dt_mesaj.degismez() RETURNS trigger ' + B + " SET search_path = pg_catalog, pg_temp AS $f$\nBEGIN\n  IF TG_OP = 'DELETE' AND current_setting('dt_mesaj.temizlik', true) = 'evet' THEN RETURN OLD; END IF;\n  RAISE EXCEPTION 'Mesaj günlüğü değiştirilemez ve silinemez' USING ERRCODE = 'DT005';\nEND\n$f$;",
      'DROP TRIGGER IF EXISTS degismez ON dt_mesaj.olay;', 'CREATE TRIGGER degismez BEFORE UPDATE OR DELETE ON dt_mesaj.olay FOR EACH ROW EXECUTE FUNCTION dt_mesaj.degismez();',
      'DROP TRIGGER IF EXISTS degismez ON dt_mesaj.konu;', 'CREATE TRIGGER degismez BEFORE UPDATE OR DELETE ON dt_mesaj.konu FOR EACH ROW EXECUTE FUNCTION dt_mesaj.degismez();',
      // T.C. Kimlik No denetimi (uygulamadaki TK.sorun ve MSJ.tcVar ile aynı)
      'CREATE OR REPLACE FUNCTION dt_mesaj.tc_var(t text) RETURNS boolean ' + B + " IMMUTABLE SET search_path = pg_catalog, pg_temp AS $f$\nDECLARE m text[]; d integer[]; tek integer; cift integer; r text;\nBEGIN\n  FOR m IN SELECT regexp_matches(coalesce(t, ''), '(?:^|[^0-9])([0-9]{11}|[0-9]{3}[ .][0-9]{3}[ .][0-9]{3}[ .][0-9]{2})(?![0-9])', 'g') LOOP\n" +
      "    r := regexp_replace(m[1], '[^0-9]', '', 'g');\n    d := ARRAY(SELECT substr(r, i, 1)::integer FROM generate_series(1, 11) i ORDER BY i);\n    tek := d[1] + d[3] + d[5] + d[7] + d[9]; cift := d[2] + d[4] + d[6] + d[8];\n" +
      '    IF d[1] <> 0 AND d[10] = ((tek * 7 - cift) % 10 + 10) % 10 AND d[11] = (tek + cift + d[10]) % 10 THEN RETURN true; END IF;\n  END LOOP;\n  RETURN false;\nEND\n$f$;',
      'CREATE OR REPLACE FUNCTION dt_mesaj.yazi_sorun(v jsonb, ad text, n integer, bos_olur boolean) RETURNS text ' + B + " IMMUTABLE SET search_path = pg_catalog, pg_temp AS $f$\nDECLARE t text;\nBEGIN\n  IF v IS NULL OR jsonb_typeof(v) = 'null' OR v = '\"\"'::jsonb THEN RETURN CASE WHEN bos_olur THEN '' ELSE ad || ' boş' END; END IF;\n" +
      "  IF jsonb_typeof(v) <> 'string' THEN RETURN ad || ' yazı değil'; END IF;\n  t := v #>> '{}';\n  IF NOT bos_olur AND btrim(t, E' \\t\\n') = '' THEN RETURN ad || ' boş'; END IF;\n  IF char_length(t) > n THEN RETURN ad || ' en çok ' || n || ' karakter olabilir'; END IF;\n" +
      "  IF dt_mesaj.tc_var(t) THEN RETURN 'Mesaja T.C. Kimlik No yazılmaz; donör numarasını ya da hasta kodunu kullanın'; END IF;\n  RETURN '';\nEND\n$f$;",
      'CREATE OR REPLACE FUNCTION dt_mesaj.gun_gecerli(v jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $f$\n  SELECT v IS NULL OR jsonb_typeof(v) = \'null\' OR (jsonb_typeof(v) = \'number\' AND (v #>> \'{}\') ~ \'^[2-7][0-9]{4}$\')\n$f$;',
      'CREATE OR REPLACE FUNCTION dt_mesaj.birim_gecerli(b text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $f$ SELECT coalesce(b, \'\') ~ \'^(B:[A-Z]{3}|K:(es|mih|mali))$\' $f$;',
      // olayın biçimi: '' ya da sorun
      'CREATE OR REPLACE FUNCTION dt_mesaj.sorun(o jsonb) RETURNS text ' + B + " STABLE SET search_path = pg_catalog, pg_temp AS $f$\nDECLARE g jsonb := o -> 'g'; tip text := o ->> 'tip'; b text := o ->> 'birim'; L text[]; s text; k jsonb; a text;\nBEGIN\n" +
      "  IF jsonb_typeof(o) <> 'object' OR g IS NULL OR jsonb_typeof(g) <> 'object' THEN RETURN 'Olay okunamadı'; END IF;\n" +
      "  IF coalesce(o ->> 'id', '') !~ '^[a-z0-9][a-z0-9-]{7,63}$' OR coalesce(o ->> 'konu', '') !~ '^[a-z0-9][a-z0-9-]{7,63}$' THEN RETURN 'Olayın kimliği geçersiz'; END IF;\n" +
      "  IF NOT dt_mesaj.birim_gecerli(b) THEN RETURN 'Gönderen birim geçersiz'; END IF;\n  s := dt_mesaj.yazi_sorun(o -> 'kisi', 'Ad', 80, false); IF s <> '' THEN RETURN s; END IF;\n" +
      "  IF coalesce(o ->> 'zaman', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]+)?Z$' THEN RETURN 'Olayın zamanı geçersiz'; END IF;\n  BEGIN PERFORM (o ->> 'zaman')::timestamptz; EXCEPTION WHEN others THEN RETURN 'Olayın zamanı geçersiz'; END;\n" +
      "  IF tip = 'ac' THEN\n    IF coalesce(g ->> 'tur', '') NOT IN ('konu', 'duyuru') THEN RETURN 'Konunun türü geçersiz'; END IF;\n    IF coalesce(jsonb_typeof(g -> 'birimler'), '') <> 'array' OR jsonb_array_length(g -> 'birimler') = 0 THEN RETURN 'Alıcı birim geçersiz'; END IF;\n" +
      "    L := ARRAY(SELECT jsonb_array_elements_text(g -> 'birimler'));\n    IF EXISTS (SELECT 1 FROM unnest(L) x WHERE NOT dt_mesaj.birim_gecerli(x)) THEN RETURN 'Alıcı birim geçersiz'; END IF;\n    IF NOT (b = ANY (L)) THEN RETURN 'Gönderen birim konuda yok'; END IF;\n" +
      "    IF cardinality(L) <> (SELECT count(DISTINCT x) FROM unnest(L) x) THEN RETURN 'Birim iki kez yazılmış'; END IF;\n    IF g ->> 'tur' = 'konu' AND cardinality(L) > 2 THEN RETURN 'Konu en çok iki birim arasındadır'; END IF;\n    IF g ->> 'tur' = 'duyuru' AND cardinality(L) < 2 THEN RETURN 'Duyurunun alıcısı yok'; END IF;\n" +
      "    IF g ->> 'tur' = 'duyuru' AND b NOT LIKE 'K:%' THEN RETURN 'Duyuruyu Koordinasyon birimleri gönderir'; END IF;\n    IF NOT dt_mesaj.gun_gecerli(g -> 'sonT') THEN RETURN 'Son gün geçersiz'; END IF;\n" +
      "    s := dt_mesaj.yazi_sorun(g -> 'baslik', 'Konu', 120, false); IF s <> '' THEN RETURN s; END IF;\n    s := dt_mesaj.yazi_sorun(g -> 'metin', 'Mesaj', 4000, false); IF s <> '' THEN RETURN s; END IF;\n    s := dt_mesaj.yazi_sorun(g -> 'sablon', 'Hazır konu', 20, true); IF s <> '' THEN RETURN s; END IF;\n    s := dt_mesaj.yazi_sorun(g -> 'kime', 'Kişi', 80, true); IF s <> '' THEN RETURN s; END IF;\n" +
      "    k := g -> 'kayit';\n    IF k IS NOT NULL AND jsonb_typeof(k) <> 'null' THEN\n      IF jsonb_typeof(k) <> 'object' THEN RETURN 'Kayıt bağı geçersiz'; END IF;\n      FOREACH a IN ARRAY ARRAY['t', 'unit', 'hk', 'ek'] LOOP s := dt_mesaj.yazi_sorun(k -> a, 'Kayıt bağı', 60, true); IF s <> '' THEN RETURN s; END IF; END LOOP;\n      IF NOT dt_mesaj.gun_gecerli(k -> 'g') THEN RETURN 'Kayıt günü geçersiz'; END IF;\n    END IF;\n    RETURN '';\n" +
      "  ELSIF tip = 'yaz' THEN\n    k := g -> 'cevap';\n    IF k IS NOT NULL AND jsonb_typeof(k) <> 'null' AND (jsonb_typeof(k) <> 'object' OR coalesce(jsonb_typeof(k -> 'deger'), '') <> 'number' OR NOT dt_mesaj.gun_gecerli(k -> 'deger') OR dt_mesaj.yazi_sorun(k -> 'alan', 'Alan', 20, true) <> '') THEN RETURN 'Cevap geçersiz'; END IF;\n    RETURN dt_mesaj.yazi_sorun(g -> 'metin', 'Mesaj', 4000, false);\n" +
      "  ELSIF tip = 'oku' THEN RETURN CASE WHEN coalesce(g ->> 'kadar', '') ~ '^[a-z0-9][a-z0-9-]{7,63}$' THEN '' ELSE 'Okunan mesaj geçersiz' END;\n  ELSIF tip = 'geri' THEN RETURN CASE WHEN coalesce(g ->> 'olay', '') ~ '^[a-z0-9][a-z0-9-]{7,63}$' THEN '' ELSE 'Geri alınan mesaj geçersiz' END;\n" +
      "  ELSIF tip = 'durum' THEN RETURN CASE WHEN coalesce(g ->> 'durum', '') IN ('kapandi', 'acik') THEN '' ELSE 'Durum geçersiz' END;\n  ELSIF tip = 'sure' THEN RETURN CASE WHEN dt_mesaj.gun_gecerli(g -> 'sonT') THEN '' ELSE 'Son gün geçersiz' END;\n  ELSIF tip = 'ata' THEN RETURN dt_mesaj.yazi_sorun(g -> 'kisi', 'Kişi', 80, true);\n  END IF;\n  RETURN 'Olayın türü tanınmadı';\nEND\n$f$;",
      // veritabanı kullanıcısının birimleri
      'CREATE OR REPLACE FUNCTION dt_mesaj.birimlerim() RETURNS text[] ' + B + ' STABLE' + G + "\nDECLARE b text[]; x text[]; r record;\nBEGIN\n  SELECT coalesce(array_agg(y.birim), ARRAY[]::text[]) INTO b FROM dt_mesaj.yetki_birim y WHERE y.tur = 'vt' AND y.kullanici = session_user;\n" +
      "  IF to_regclass('dt.yetki_bolge') IS NOT NULL THEN\n    EXECUTE 'SELECT coalesce(array_agg(''B:'' || y.bolge_kodu), ARRAY[]::text[]) FROM dt.yetki_bolge y WHERE y.kullanici = session_user' INTO x; b := b || x;\n  END IF;\n" +
      "  FOR r IN SELECT * FROM (VALUES ('dt_koordinasyon', ARRAY['K:es', 'K:mih', 'K:mali']), ('dt_eslesme', ARRAY['K:es']), ('dt_mihmandarlik', ARRAY['K:mih']), ('dt_mali', ARRAY['K:mali'])) v(rol, birim) LOOP\n" +
      "    IF EXISTS (SELECT 1 FROM pg_roles p WHERE p.rolname = r.rol) AND pg_has_role(session_user, r.rol, 'MEMBER') THEN b := b || r.birim; END IF;\n  END LOOP;\n  RETURN ARRAY(SELECT DISTINCT z FROM unnest(b) z WHERE dt_mesaj.birim_gecerli(z) ORDER BY z);\nEND\n$f$;",
      // ekleme: bütün yollar buradan geçer. benim: kullanıcının birimleri; ad: doluysa olaydaki kişi bu ad olmalı (web)
      'CREATE OR REPLACE FUNCTION dt_mesaj.isle(benim text[], kul text, ad text, olaylar jsonb) RETURNS TABLE (id text, no bigint, alindi text, neden text) ' + B + G + "\nDECLARE o jsonb; k dt_mesaj.konu%ROWTYPE; v dt_mesaj.olay%ROWTYPE; s text; t text; hedef text;\nBEGIN\n" +
      "  IF jsonb_typeof(olaylar) <> 'array' OR jsonb_array_length(olaylar) > 500 THEN RAISE EXCEPTION 'Gönderi en çok 500 olaydan oluşan bir dizi olmalı' USING ERRCODE = 'DT004'; END IF;\n  PERFORM pg_advisory_xact_lock(7204931, 1);\n" +
      "  FOR o IN SELECT x FROM jsonb_array_elements(olaylar) x LOOP\n    s := dt_mesaj.sorun(o); t := o ->> 'tip';\n    IF s = '' AND NOT (o ->> 'birim' = ANY (benim)) THEN s := 'Bu birim adına yazma yetkiniz yok'; END IF;\n    IF s = '' AND ad IS NOT NULL AND o ->> 'kisi' IS DISTINCT FROM ad THEN s := 'Mesajdaki ad oturumun adıyla aynı değil'; END IF;\n" +
      "    IF s = '' THEN\n      SELECT * INTO v FROM dt_mesaj.olay y WHERE y.olay_id = o ->> 'id';\n      IF FOUND THEN\n        IF v.konu_id = o ->> 'konu' AND v.tip = t AND v.birim = o ->> 'birim' AND v.kisi = o ->> 'kisi' AND v.g = jsonb_strip_nulls(o -> 'g') THEN\n" +
      "          RETURN QUERY SELECT v.olay_id, v.olay_no, to_char(v.alindi AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'), NULL::text; CONTINUE;\n        END IF;\n        s := 'Aynı kimlikle başka içerik';\n      END IF;\n    END IF;\n" +
      "    IF s = '' THEN\n      SELECT * INTO k FROM dt_mesaj.konu y WHERE y.konu_id = o ->> 'konu';\n      IF t = 'ac' THEN\n        IF FOUND THEN s := 'Bu konu zaten açılmış';\n        ELSE INSERT INTO dt_mesaj.konu (konu_id, tur, birimler, acan_birim, acan_kisi) VALUES (o ->> 'konu', o #>> '{g,tur}', ARRAY(SELECT jsonb_array_elements_text(o #> '{g,birimler}')), o ->> 'birim', o ->> 'kisi'); END IF;\n" +
      "      ELSIF NOT FOUND OR NOT (o ->> 'birim' = ANY (k.birimler)) THEN s := 'Konu bulunamadı';\n      ELSIF k.tur = 'duyuru' AND o ->> 'birim' <> k.acan_birim AND t <> 'oku' THEN s := 'Duyuru cevaplanmaz';\n" +
      "      ELSIF t IN ('oku', 'geri') THEN\n        hedef := CASE WHEN t = 'oku' THEN o #>> '{g,kadar}' ELSE o #>> '{g,olay}' END;\n        IF NOT EXISTS (SELECT 1 FROM dt_mesaj.olay y WHERE y.olay_id = hedef AND y.konu_id = k.konu_id AND y.tip IN ('ac', 'yaz') AND (t = 'oku' OR (y.birim = o ->> 'birim' AND y.kisi = o ->> 'kisi'))) THEN s := 'Mesaj bulunamadı'; END IF;\n      END IF;\n    END IF;\n" +
      "    IF s <> '' THEN RETURN QUERY SELECT left(coalesce(o ->> 'id', ''), 64), NULL::bigint, NULL::text, s; CONTINUE; END IF;\n" +
      "    INSERT INTO dt_mesaj.olay (olay_id, konu_id, tip, birim, kisi, zaman, kullanici, g) VALUES (o ->> 'id', o ->> 'konu', t, o ->> 'birim', o ->> 'kisi', (o ->> 'zaman')::timestamptz, kul, jsonb_strip_nulls(o -> 'g')) RETURNING * INTO v;\n" +
      "    RETURN QUERY SELECT v.olay_id, v.olay_no, to_char(v.alindi AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'), NULL::text;\n  END LOOP;\nEND\n$f$;",
      // okuma: birimlerin gördüğü olaylar. Duyuruda bir bölge başka bölgenin okumasını görmez
      'CREATE OR REPLACE FUNCTION dt_mesaj.ver(benim text[], imlec bigint, sinir integer) RETURNS TABLE (no bigint, olay text) LANGUAGE sql STABLE' + G + "\n  SELECT o.olay_no, jsonb_build_object('id', o.olay_id, 'konu', o.konu_id, 'tip', o.tip, 'birim', o.birim, 'kisi', o.kisi, 'zaman', to_char(o.zaman AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'), 'g', o.g, 'no', o.olay_no, 'alindi', to_char(o.alindi AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'))::text\n" +
      "  FROM dt_mesaj.olay o JOIN dt_mesaj.konu k ON k.konu_id = o.konu_id\n  WHERE o.olay_no > coalesce(imlec, 0) AND k.birimler && benim AND (k.tur <> 'duyuru' OR o.birim = k.acan_birim OR o.birim = ANY (benim) OR k.acan_birim = ANY (benim))\n  ORDER BY o.olay_no LIMIT least(greatest(coalesce(sinir, 500), 1), 1000)\n$f$;",
      'CREATE OR REPLACE FUNCTION dt_mesaj.gonder(olaylar jsonb) RETURNS TABLE (id text, no bigint, alindi text, neden text) LANGUAGE sql' + G + ' SELECT * FROM dt_mesaj.isle(dt_mesaj.birimlerim(), session_user::text, NULL, olaylar) $f$;',
      'CREATE OR REPLACE FUNCTION dt_mesaj.al(imlec bigint, sinir integer) RETURNS TABLE (no bigint, olay text) LANGUAGE sql STABLE' + G + ' SELECT * FROM dt_mesaj.ver(dt_mesaj.birimlerim(), imlec, sinir) $f$;',
      // web: kişi adına (kimliği web sunucusu doğrular); ad ve birimler yetki_birim’den, istemciden değil
      'CREATE OR REPLACE FUNCTION dt_mesaj.web_ben(kim text) RETURNS TABLE (ad text, birimler text[]) LANGUAGE sql STABLE' + G + " SELECT max(y.ad), array_agg(y.birim ORDER BY y.birim) FROM dt_mesaj.yetki_birim y WHERE y.tur = 'web' AND y.kullanici = kim HAVING count(*) > 0 $f$;",
      'CREATE OR REPLACE FUNCTION dt_mesaj.web_gonder(kim text, olaylar jsonb) RETURNS TABLE (id text, no bigint, alindi text, neden text) ' + B + G + "\nDECLARE b record;\nBEGIN\n  SELECT * INTO b FROM dt_mesaj.web_ben(kim);\n  IF NOT FOUND OR coalesce(b.ad, '') = '' THEN RAISE EXCEPTION 'Bu kullanıcıya birim ya da ad tanımlanmamış' USING ERRCODE = '42501'; END IF;\n  RETURN QUERY SELECT * FROM dt_mesaj.isle(b.birimler, 'web:' || kim, b.ad, olaylar);\nEND\n$f$;",
      'CREATE OR REPLACE FUNCTION dt_mesaj.web_al(kim text, imlec bigint, sinir integer) RETURNS TABLE (no bigint, olay text) LANGUAGE sql STABLE' + G + ' SELECT v.* FROM dt_mesaj.web_ben(kim) b, LATERAL dt_mesaj.ver(b.birimler, imlec, sinir) v $f$;',
      'CREATE OR REPLACE FUNCTION dt_mesaj.son() RETURNS bigint LANGUAGE sql STABLE' + G + ' SELECT coalesce(max(o.olay_no), 0) FROM dt_mesaj.olay o $f$;',
      // saklama süresi: verilen günden önce kapanmış (ve o günden sonra hareketi olmayan) konuları siler; yalnız şemanın sahibi
      'CREATE OR REPLACE FUNCTION dt_mesaj.temizle(once date) RETURNS integer ' + B + " SET search_path = pg_catalog, pg_temp AS $f$\nDECLARE L text[];\nBEGIN\n  L := ARRAY(SELECT k.konu_id FROM dt_mesaj.konu k WHERE (SELECT max(o.alindi) FROM dt_mesaj.olay o WHERE o.konu_id = k.konu_id) < once\n    AND (k.tur = 'duyuru' OR (SELECT o.g ->> 'durum' FROM dt_mesaj.olay o WHERE o.konu_id = k.konu_id AND o.tip IN ('durum', 'yaz') ORDER BY o.olay_no DESC LIMIT 1) = 'kapandi'));\n" +
      "  PERFORM set_config('dt_mesaj.temizlik', 'evet', true);\n  DELETE FROM dt_mesaj.olay o WHERE o.konu_id = ANY (L);\n  DELETE FROM dt_mesaj.konu k WHERE k.konu_id = ANY (L);\n  PERFORM set_config('dt_mesaj.temizlik', '', true);\n  RETURN cardinality(L);\nEND\n$f$;",
      // izinler: önce herkesten alınır, sonra yalnız gereken işlevler verilir
      "DO $f$\nDECLARE r text;\nBEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dt_web') THEN\n    BEGIN CREATE ROLE dt_web NOLOGIN; EXCEPTION WHEN insufficient_privilege THEN NULL; END;\n  END IF;\n  REVOKE ALL ON SCHEMA dt_mesaj FROM PUBLIC;\n  REVOKE ALL ON ALL TABLES IN SCHEMA dt_mesaj FROM PUBLIC;\n  REVOKE ALL ON ALL FUNCTIONS IN SCHEMA dt_mesaj FROM PUBLIC;\n" +
      '  FOREACH r IN ARRAY ARRAY[' + ROLLER.map(function (x) { return "'" + x + "'"; }).join(', ') + "] LOOP\n    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN\n      EXECUTE format('GRANT USAGE ON SCHEMA dt_mesaj TO %I', r);\n      EXECUTE format('GRANT EXECUTE ON FUNCTION dt_mesaj.birimlerim(), dt_mesaj.gonder(jsonb), dt_mesaj.al(bigint, integer) TO %I', r);\n    END IF;\n  END LOOP;\n" +
      "  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dt_web') THEN\n    GRANT USAGE ON SCHEMA dt_mesaj TO dt_web;\n    GRANT EXECUTE ON FUNCTION dt_mesaj.web_ben(text), dt_mesaj.web_gonder(text, jsonb), dt_mesaj.web_al(text, bigint, integer), dt_mesaj.son() TO dt_web;\n  END IF;\nEND\n$f$;",
      'INSERT INTO dt_mesaj.surum (surum) VALUES (' + MP.SURUM + ') ON CONFLICT (surum) DO NOTHING;'
    ].join('\n') + '\n';
  };
  /** psql dosyası (kurulum paketinde mesajlasma.sql): tek işlem, yeniden çalıştırılabilir */
  MP.dosya = function () {
    return '-- Donör Takip · mesajlaşma şeması (dt_mesaj) · sürüm ' + MP.SURUM + '\n-- Çalıştırma:   psql -h SUNUCU -U KURAN_KULLANICI -d VERITABANI -f mesajlasma.sql\n-- Kaynağın şemasından (dt) ayrıdır; var olan mesajlara dokunmaz, yeniden çalıştırılabilir. Bilgisayar programı da kurar: Mesajlar › Bağlantı.\n-- Web sunucusunun kullanıcısı:   GRANT dt_web TO sunucu_kullanicisi;   kişiler: INSERT INTO dt_mesaj.yetki_birim …\n' +
      '\\set ON_ERROR_STOP on\n\\encoding UTF8\nBEGIN;\nSET LOCAL standard_conforming_strings = on;\nSET LOCAL client_min_messages = warning;\n' + MP.sql() + "COMMIT;\n\\echo 'Mesajlaşma kuruldu.'\n";
  };

  /* ---------------- istemci (bilgisayar programı; bag: js/app.js › pgBag ya da masaustu/pg.js bağlantısı) ---------------- */
  var tek = function (bag, sql) { return Promise.resolve(bag.sorgu(sql)).then(function (r) { var L = r.sonuclar; return L[L.length - 1].satirlar; }); };
  var dizi = function (t) { return S(t).replace(/^\{|\}$/g, '').split(',').map(function (x) { return x.replace(/^"|"$/g, ''); }).filter(Boolean); };
  /** veritabanında mesajlaşma var mı → { var, surum, yetkili, birimler, kurabilir } */
  MP.durum = function (bag) {
    return tek(bag, "SELECT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'dt_mesaj' AND c.relname = 'olay'), CASE WHEN to_regnamespace('dt_mesaj') IS NULL THEN false ELSE has_schema_privilege('dt_mesaj', 'USAGE') END, has_database_privilege(current_database(), 'CREATE')").then(function (r) {
      var D = { var: r[0][0] === 't', yetkili: r[0][1] === 't', kurabilir: r[0][2] === 't', surum: 0, birimler: [] };
      if (!D.var || !D.yetkili) return D;
      return tek(bag, "SELECT dt_mesaj.birimlerim(), CASE WHEN has_table_privilege('dt_mesaj.surum', 'SELECT') THEN 1 ELSE 0 END").then(function (s) {
        D.birimler = dizi(s[0][0]); D.sahip = s[0][1] === '1';
        return D.sahip ? tek(bag, 'SELECT max(surum) FROM dt_mesaj.surum').then(function (v) { D.surum = +v[0][0] || 0; return D; }) : D;
      });
    });
  };
  MP.kur = function (bag) {
    return Promise.resolve(bag.sorgu('BEGIN; SET LOCAL standard_conforming_strings = on; SET LOCAL client_min_messages = warning;\n' + MP.sql() + 'COMMIT;')).catch(function (e) { return Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }).then(function () { throw e; }); });
  };
  /** olayları gönderir → { kabul: [{ id, no, alindi }], ret: [{ id, neden }] } */
  MP.gonder = function (bag, L) {
    return tek(bag, 'SELECT id, no, alindi, neden FROM dt_mesaj.gonder(' + q(JSON.stringify(L)) + '::jsonb)').then(sonucAyir);
  };
  function sonucAyir(r) {
    var R = { kabul: [], ret: [] };
    r.forEach(function (s) { if (s[3] == null) R.kabul.push({ id: s[0], no: +s[1], alindi: s[2] }); else R.ret.push({ id: s[0], neden: s[3] }); });
    return R;
  }
  MP.sonucAyir = sonucAyir;
  /** imleçten sonraki olaylar → { olaylar, imlec, dahasi } */
  MP.al = function (bag, imlec, sinir) {
    sinir = sinir || 500;
    return tek(bag, 'SELECT no, olay FROM dt_mesaj.al(' + (Math.floor(+imlec) || 0) + ', ' + sinir + ')').then(function (r) {
      return { olaylar: r.map(function (s) { return JSON.parse(s[1]); }), imlec: r.length ? +r[r.length - 1][0] : Math.floor(+imlec) || 0, dahasi: r.length === sinir };
    });
  };
  root.MSJPG = MP;
})(typeof window !== 'undefined' ? window : globalThis);
