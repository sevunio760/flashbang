# ФЛЭШПОИНТ — тактический шутер 5×5 (браузер, Three.js r149)

Готовая игра: `dist/index.html` — один файл, открывается двойным кликом (одиночная игра с ботами).
Сетевая игра (вкладка «СЕТЬ») работает только внутри артефакта Claude (нужна возможность `room`).

## Сборка из исходников
    npm install        # ставит three@0.149.0
    python3 tools/build.py   # собирает dist/index.html

Порядок файлов важен (общая область видимости, `const`): см. список `order` в tools/build.py.

## Структура src/
- map_data.js — данные 4 карт
- 01_core.js — математика, коллизии, настройки; 02_render.js / 02d_post.js — рендер и постобработка
- 02b_models.js / 02c_arsenal.js / 02e_chars.js — модели оружия, ножей, бойцов
- 03_audio.js — звук; 04_actors.js / 04b_grenades.js / 05_bots.js — игроки, гранаты, боты
- 06_game.js — раунды, бомба, экономика; 07_ui_input.js — HUD, ввод, закупка
- 09_skins.js / 10_meta_ui.js — скины, кейсы, инвентарь, меню
- 11_net.js — сеть: лобби, комнаты, хост-авторитетный матч (room presence)
- 08_main.js — главный цикл; template.html, style.css

## Тесты (Playwright + Chrome)
tools/test_fast.py, test_maps.py — одиночная игра; tools/test_net.py + tools/mockroom.js — два клиента через мок комнаты.
(в тестах пути /home/claude/game зашиты — поправьте под себя)
