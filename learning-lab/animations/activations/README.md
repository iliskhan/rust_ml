# Активация и её чувствительность

Оригинальная сцена 40 с, ManimGX 0.1.1, 720p30, без звука.
Числа из действующих TypeScript-функций; Python только рисует.
B12/R01/R02/R04/R06, U02/U04/U05/U07/U08. Просмотр не даёт зачёта.

Из корня проекта (Node 24, существующий Python 3.13 venv):

```powershell
node learning-lab/animations/export-foundations.ts
work/backprop-pilot/venv/Scripts/manimgx.exe inspect learning-lab/animations/activations/activations.py TopicScene -t 4,9,15,22,30,37,end -o work/backprop-pilot/activations-inspect.png
work/backprop-pilot/venv/Scripts/python.exe learning-lab/animations/activations/render-assets.py
```

Постер 30 с. Прогноз 9 с, объяснение после 12 с. Текстовая альтернатива и новый
случай находятся в fixture.lesson и отображаются общим TopicAnimation.
Рендер без аудио и необязательные субтитры: [общий конвейер](../README.md). Математические ограничения
указаны в lesson.note; приёмка/публикация ведутся в PLAN.md и PROGRESS.md.
