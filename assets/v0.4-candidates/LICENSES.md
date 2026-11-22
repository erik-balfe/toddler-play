# Кандидаты картинок и голоса для Toddler Play v0.4

Это **материалы для выбора**, не ассеты релизного приложения. Приложение пока не собрано и не выложено.

## Картинки

Все 34 карточки сгенерированы заранее через **Grok Imagine** (подписка Grok, без API-ключей), одним фиксированным стилем: реалистичное, но дружелюбное животное целиком, три четверти, мягкий студийный свет, ровный бледно-серый фон. Фон снят открытым `rembg` (модель `isnet-general-use`), кадр приведён к квадрату 768 px.

По потребительским условиям xAI результат можно использовать при заметной атрибуции **«Created with Grok»** (этот файл, `ASSETS.md`, подпись на листах и позже — экран «О программе» у родителя, не детское поле). Водяных знаков на этих кадрах при визуальной проверке 2026-11-22 (зона Asia/Tbilisi) не видно.

| id | Русское имя | файл вырезки | исходник |
|---|---|---|---|
| cat_ginger | рыжий котик | cutouts/cat_ginger.png | raw/cat_ginger.jpg |
| cat_white | белый котик | cutouts/cat_white.png | raw/cat_white.jpg |
| cat_black | чёрный котик | cutouts/cat_black.png | raw/cat_black.jpg |
| cat_gray | серый котик | cutouts/cat_gray.png | raw/cat_gray.jpg |
| cat_tabby | полосатый котик | cutouts/cat_tabby.png | raw/cat_tabby.jpg |
| kitten | котёнок | cutouts/kitten.png | raw/kitten.jpg |
| dog_light | светлая собака | cutouts/dog_light.png | raw/dog_light.jpg |
| dog_dark | тёмная собака | cutouts/dog_dark.png | raw/dog_dark.jpg |
| puppy | щенок | cutouts/puppy.png | raw/puppy.jpg |
| mouse | мышка | cutouts/mouse.png | raw/mouse.jpg |
| pigeon | голубь | cutouts/pigeon.png | raw/pigeon.jpg |
| sparrow | птичка | cutouts/sparrow.png | raw/sparrow.jpg |
| duck | утка | cutouts/duck.png | raw/duck.jpg |
| goose | гусь | cutouts/goose.png | raw/goose.jpg |
| swan | лебедь | cutouts/swan.png | raw/swan.jpg |
| rooster | петух | cutouts/rooster.png | raw/rooster.jpg |
| chick | цыплёнок | cutouts/chick.png | raw/chick.jpg |
| cow | корова | cutouts/cow.png | raw/cow.jpg |
| pig | свинка | cutouts/pig.png | raw/pig.jpg |
| sheep | овечка | cutouts/sheep.png | raw/sheep.jpg |
| horse | лошадка | cutouts/horse.png | raw/horse.jpg |
| elephant | слон | cutouts/elephant.png | raw/elephant.jpg |
| giraffe | жираф | cutouts/giraffe.png | raw/giraffe.jpg |
| hippo | бегемот | cutouts/hippo.png | raw/hippo.jpg |
| lion | лев | cutouts/lion.png | raw/lion.jpg |
| zebra | зебра | cutouts/zebra.png | raw/zebra.jpg |
| monkey | обезьянка | cutouts/monkey.png | raw/monkey.jpg |
| lynx | рысь | cutouts/lynx.png | raw/lynx.jpg |
| fox | лиса | cutouts/fox.png | raw/fox.jpg |
| frog | лягушка | cutouts/frog.png | raw/frog.jpg |
| fish | рыбка | cutouts/fish.png | raw/fish.jpg |
| turtle | черепаха | cutouts/turtle.png | raw/turtle.jpg |
| butterfly | бабочка | cutouts/butterfly.png | raw/butterfly.jpg |
| bee | пчела | cutouts/bee.png | raw/bee.jpg |

Пропусков нет: для всех 34 id нашлась годная генерация. Контактные листы: `sheets/sheet-1.jpg`, `sheets/sheet-2.jpg` (и PNG).

Короткие ролики Imagine (котик мяукает / бежит) в этот набор не входят; возможность проверить позже отмечена в `docs/DESIGN-v0.4.md`.

## Образцы голоса

Одна и та же фраза, три голоса xAI TTS, язык `ru`, скорость 0.9, через OAuth подписки Grok на Hermes (без API-ключей), 2026-11-22:

> Привет! Покажи котика. Ура, молодец! Не этот. Попробуй ещё.

| файл | голос | длительность |
|---|---|---|
| voice-cosmo.mp3 | cosmo | ≈ 5.1 с |
| voice-ara.mp3 | ara | ≈ 5.4 с |
| voice-iris.mp3 | iris | ≈ 5.4 с |

Массовый пакет фраз не генерировали: ждём выбора голоса.

## Дополнительно (после выбора Эрика, 2026-11-22)

Голос **ara** утверждён. Добавлены ещё 18 вырезок в том же стиле Imagine (без водяных знаков, фон снят rembg):

| id | имя | вырезка | исходник |
|---|---|---|---|
| cat_calico | котик (трёхцветный) | cutouts/cat_calico.png | raw/cat_calico.jpg |
| cat_siamese | котик (сиамский) | cutouts/cat_siamese.png | raw/cat_siamese.jpg |
| cat_tuxedo | котик (смокинг) | cutouts/cat_tuxedo.png | raw/cat_tuxedo.jpg |
| dog_black | собака (чёрная) | cutouts/dog_black.png | raw/dog_black.jpg |
| dog_spotted | собака (пятнистая) | cutouts/dog_spotted.png | raw/dog_spotted.jpg |
| dog_red | собака (рыжая) | cutouts/dog_red.png | raw/dog_red.jpg |
| parrot_red | попугай (красный) | cutouts/parrot_red.png | raw/parrot_red.jpg |
| parrot_blue | попугай (синий) | cutouts/parrot_blue.png | raw/parrot_blue.jpg |
| parrot_green | попугай (зелёный) | cutouts/parrot_green.png | raw/parrot_green.jpg |
| fish_blue | рыбка (синяя) | cutouts/fish_blue.png | raw/fish_blue.jpg |
| fish_yellow | рыбка (жёлтая) | cutouts/fish_yellow.png | raw/fish_yellow.jpg |
| ladybug | божья коровка | cutouts/ladybug.png | raw/ladybug.jpg |
| rabbit | зайчик | cutouts/rabbit.png | raw/rabbit.jpg |
| dolphin | дельфин | cutouts/dolphin.png | raw/dolphin.jpg |
| owl | сова | cutouts/owl.png | raw/owl.jpg |
| penguin | пингвин | cutouts/penguin.png | raw/penguin.jpg |
| tiger | тигр | cutouts/tiger.png | raw/tiger.jpg |
| goat | коза | cutouts/goat.png | raw/goat.jpg |

В приложение входят сжатые WebP (`assets/animals/*.webp`, 52 файла) и полный пакет русских реплик голосом ara (`assets/voice/*.mp3`, 238 файлов, список в `tools/voice-lines.json`).

