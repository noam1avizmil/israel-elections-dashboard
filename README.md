# דפוסי הצבעה ביישובי ישראל 2009-2022

פרויקט בקורס ויזואליזציה של מידע. דשבורד אינטראקטיבי לתוצאות הבחירות לכנסת לפי יישוב, עם מאפיינים חברתיים-כלכליים וחינוכיים.

- האתר: `docs/` (GitHub Pages, D3.js v7.9). פותחים את `docs/index.html` דרך שרת מקומי.
- נתונים: `data/` (מקורות: ועדת הבחירות המרכזית, הלמ״ס). `data/bloc_mapping.csv` הוא סיווג פרשני של הרשימות לגושים.
- עיבוד מקדים: `python site_build/prepare_site_data.py` בונה את `docs/data/dashboard.json`.
- בדיקה וצילומי מסך: `python site_build/screenshots.py` (Playwright + Chrome) נכשל אם יש שגיאות בקונסול.
- סקיצות פרק 3: `python sketches/make_sketches.py`.

## Rebuild
```
pip install pandas matplotlib python-docx playwright
python site_build/prepare_site_data.py
python site_build/screenshots.py
```
