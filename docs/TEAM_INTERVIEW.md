# QRX 3.0 · Judge interview practice

Read the English answer, then explain the Russian note in your own words and point to the running exhibit.

| # | Judge question | Short answer in English | Пояснение по-русски |
|---|---|---|---|
| 1 | Why investigate QR damage? | A worn ticket makes redundancy visible in an everyday object. | Билет с царапиной даёт понятную отправную точку для разговора о проверочных байтах. |
| 2 | What is your central experiment? | Alter real modules, decode the received grid and compare the returned text. | Есть вход, контролируемое изменение и независимо проверяемый результат. |
| 3 | What does a module represent? | A module is one square. Payload modules carry masked bits. | Поисковый узор тоже состоит из клеток, но его клетки не являются байтами сообщения. |
| 4 | How does text become bytes? | TextEncoder emits UTF-8, and the count field records byte length. | Для буквы «Я» счётчик увеличивается на два. |
| 5 | Can every scanner read international text? | QRX omits ECI, so external readers can interpret non-ASCII bytes differently. | Внутренний декодер ожидает UTF-8, внешний может выбрать другую кодировку. |
| 6 | What does empty text encode? | A byte-mode header with count zero, a terminator, padding and parity. | Пустое сообщение всё равно образует полноценный символ. |
| 7 | Why stop at Version 1? | One 26-word block lets visitors follow every position and parity equation. | Нет необходимости представлять переплетение нескольких блоков. |
| 8 | How much fits at H? | Seven UTF-8 bytes. Nine data codewords must also carry the header. | Уровень H выделяет 17 остальных слов под проверки. |
| 9 | How are data bits placed? | Pairs of columns zigzag upward and downward around reserved squares. | Обход начинается снизу справа и пропускает служебные клетки. |
| 10 | Why mask the symbol? | Eight reversible patterns offer alternatives to long runs and finder-like artifacts. | Программа оценивает кандидатов и выбирает наименьший штраф. |
| 11 | How does a reader learn the mask? | Two BCH-protected format copies encode the correction level and mask index. | Декодер ищет допустимое слово формата на расстоянии не больше трёх. |
| 12 | What happens if readable format copies disagree? | Our decoder reports ambiguity and stops. | Для чтения битов нужен надёжный выбор маски и уровня. |
| 13 | What is GF(256)? | A finite field whose elements can each be represented by eight bits. | У ненулевого элемента есть обратный. Это позволяет решать уравнения. |
| 14 | Why does XOR add bytes? | Each bit is a polynomial coefficient in GF(2), where one plus one is zero. | Складываем коэффициенты по модулю два без переноса. |
| 15 | What does 0x11D do? | It reduces polynomial products to field elements of degree below eight. | Например, x⁸ заменяется выражением меньшей степени. |
| 16 | Where do parity bytes come from? | They are the remainder of shifted data divided by the generator polynomial. | После добавления остатка блок делится на генератор без остатка. |
| 17 | What is a syndrome? | A value of the received polynomial at a generator root. | Допустимый блок в каждой из этих точек даёт ноль. |
| 18 | How are unknown addresses located? | Berlekamp–Massey finds a locator, then Chien search tests each position. | Сначала выводим рекурсию, затем перебираем конечный список возможных адресов. |
| 19 | How is the correction value found? | We solve a finite-field linear system using the original syndromes and located positions. | Элемент справа в уравнении — синдром, неизвестные — величины ошибок. |
| 20 | Why can ten changed squares be easy to repair? | Several changed bits can share one codeword. | В начальном примере затронуты четыре слова уровня M, предел равен пяти. |
| 21 | What is an erasure? | A word with a known unreliable address and an unknown original value. | Адрес можно сообщить, исходное значение восстановит алгоритм. |
| 22 | How do you obtain erasure addresses? | We map the planned footprint to word addresses before altering any cells. | Контрольная матрица не используется для тайного обнаружения позиций. |
| 23 | How do mixed errors affect the bound? | The guarantee is 2e+s≤r for e unknown errors and s supplied erasures. | Даже неповреждённое помеченное слово тратит один адрес подсказки. |
| 24 | How are known positions used mathematically? | Each known location cancels its exponential contribution from the syndrome sequence. | Остаток последовательности используется для поиска неизвестных адресов. |
| 25 | What can happen above the bound? | The decoder may reject or miscorrect, and some inputs still recover. | Тест строит пример, в котором результат — другой допустимый блок. |
| 26 | Are zero final syndromes proof of the original text? | They establish block validity. The experiment separately compares the decoded text. | Две проверки отвечают на разные вопросы. |
| 27 | What if the finder is covered? | Our known grid remains aligned. A camera could fail before decoding starts. | Мы учитываем структурный урон отдельно от символьных ошибок. |
| 28 | Why use three explanation levels? | The same trace can support a practical explanation, a code view or equations. | Смена уровня не меняет вычисления и результат опыта. |
| 29 | How expensive is the correction solver? | Syndromes cost O(nr), and Gaussian elimination on t locations costs O(t³). | В QRX n=26; пакетные испытания выполняются в отдельном worker. |
| 30 | What did independent tests verify? | Version 1 reference matrices and 32 independently calculated mask penalties. | Покажите отдельно проверку модулей и проверку выбора маски. |
| 31 | Which external libraries compute the core? | The shipped math is our project’s TypeScript. React renders the interface; reference encoders are test tools. | Не приписывайте React математический декодер или команде внешние библиотеки. |
| 32 | Can a judge repeat a trial? | Use the same message, level, coordinates or seed, pattern and intensity. | Время выполнения может измениться, состояние матрицы повторится. |
| 33 | How was AI involved? | Codex assisted with the code, documentation and automated test execution. | Покажите AI_USAGE.md; не выдавайте машинную работу за личный вклад. |
| 34 | What did each student contribute? | Each member should name and demonstrate only work they personally completed. | Перед интервью впишите только реальные, проверяемые примеры работы участников. |
| 35 | What remains unverified? | Physical camera performance, universal scanner text interpretation and real-device usability. | Различайте тест Chromium и опыт с телефоном в руках. |

## Four individual exercises

1. Encode A at M. Predict the first three codewords on paper, then compare to From Text to QR. Explain the four-bit offset.
2. Choose a corner obstruction. Predict its effect on structure and count actual changed cells. Modify one size parameter, repeat and explain.
3. Take one repair event. Recalculate the XOR in binary, then explain why locating the byte required syndromes first.
4. Repeat the same eight distributed flips with zero and eight address hints. Explain the guarantee, then modify a seeded test to cover a mixed case with one unknown error.

Rotate exercises. Each member should also be able to rebuild the HTML from source and identify one failure case without assistance.
