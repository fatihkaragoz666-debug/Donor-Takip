# tests/eski

Yayımlanmış sürümlerin **değiştirilmemiş** kopyaları. Testler, sahadaki kurulumların yeni sürümle yükseltilmesini bunlarla sınar.

| Dosya | Nedir | Kullanan test |
|---|---|---|
| `postgres-1.0.110.js` | 1.0.110’un PostgreSQL model üreticisi (`js/postgres.js`, commit `aaf172e`; model sürümü 1) | `postgres.test.js` (yükseltme), `postgres-bolge-arayuz.test.js` |
| `postgres-1.0.113.js` | 1.0.113’ün PostgreSQL model üreticisi (commit `0b2bcb0`; model sürümü 2; 1.0.117’ye kadar aynı dosya) | `postgres.test.js` (yükseltme 2 → 3), `postgres-bolge-arayuz.test.js` |

Bu dosyalar düzenlenmez: testin anlamı, veritabanının o sürümün yazdığı SQL ile kurulmuş olmasıdır. Uygulamaya ve programa girmez
(`app/src/main/assets/www` dışındadır). Yeni bir model sürümü çıktığında bir önceki sürümün üreticisi buraya aynı yolla eklenir:

    git show <commit>:app/src/main/assets/www/js/postgres.js > tests/eski/postgres-<sürüm>.js
