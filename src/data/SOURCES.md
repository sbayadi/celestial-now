# Источники данных, расчётов и графики

Этот файл находится в `src/data/` рядом с каталогом звёзд и фигурами созвездий.

## Астрономические данные и расчёты

- **Звёзды** — David Nash / Astronomy Nexus (Astronexus), [HYG v4.1](https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/hygdata_v41.csv), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). SHA-256 исходного CSV: `D9F69FD86BBF90A4E4D52B4C5C53EACFA6DFC0BFDEF85BFD94F095E0BEBE4EBD`. Файл `hyg-stars.json` — адаптированная выборка на условиях той же лицензии. Из CSV исключено Солнце, оставлены звёзды с видимой звёздной величиной ≤ 5.5 и все вершины фигур. Сохранены HYG ID, HIP, название или каталожное обозначение, прямое восхождение J2000 в часах, склонение J2000 в градусах и видимая звёздная величина.
- **Созвездия** — упрощённые схемы связей звёзд по HIP, составленные для проекта. Они показывают фигуры, а не официальные границы созвездий. [Описание Stellarium Western](https://github.com/Stellarium/stellarium-skycultures/blob/master/western/description.md) указывает CC BY-SA для текста и данных без номера версии и Free Art License для иллюстраций. Файлы Western в проект не включены.
- В текущей выборке HYG 2865 звёзд. Все HIP из восьми фигур присутствуют в выборке. [Лицензия в каталоге исходного CSV](https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/LICENSE).
- **Astronomy Engine 2.1.19**, Donald Cross — библиотека с лицензией MIT. В атласе преобразует координаты звёзд J2000 в горизонтальные и рассчитывает топоцентрические положения Луны и планет. Для натальной карты вычисляет геоцентрические эклиптические долготы. [Репозиторий Astronomy Engine](https://github.com/cosinekitty/astronomy), [текст лицензии](https://github.com/cosinekitty/astronomy/blob/master/LICENSE).
- **Города** — статический справочник в `src/observation.ts` с координатами и часовыми поясами. GeoNames публикует данные на условиях CC BY. [Условия GeoNames](https://www.geonames.org/export/), [Москва](https://www.geonames.org/524901/moscow.html), [Лондон](https://www.geonames.org/2643743/london.html), [Нью-Йорк](https://www.geonames.org/5128581/new-york-city.html), [Сидней](https://www.geonames.org/2147714/sydney.html).

## Графика и шрифт

- Звёздный фон Home, карты атласа и натальное колесо рисуются в SVG компонентами проекта. Звёзды на Home декоративны. Звёзды и фигуры в Sky Atlas используют данные, указанные выше.
- Гравировка в `HoroscopeCard.tsx` нарисована средствами SVG. Обложка Voyager Golden Record служит визуальным референсом. Оригинальное изображение NASA/JPL в приложение не включено. [Обложка Voyager Golden Record, NASA/JPL](https://science.nasa.gov/mission/voyager/golden-record-cover/).
- **Inter Variable** подключён через `@fontsource-variable/inter`. Авторство — The Inter Project Authors, лицензия SIL Open Font License 1.1. [Проект Inter](https://github.com/rsms/inter), [текст лицензии](https://github.com/rsms/inter/blob/master/LICENSE.txt).
