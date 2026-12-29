# visual

1. The site's promise is «когда числа можно менять», but the home hero is a static picture. In nine measured lessons the first slider sits 2146-3119 px down at 1280.
2. It looks generic because all 21 pages share one template: white bordered boxes on a near-white page, default Windows font, no pictures on six pages. Only the films have character, and the labs do not reuse their colours.
3. Direction: "one number, one colour, one dark stage". Use a live neuron on the home page and at the top of #neuron, one small picture per lesson, a dark film frame with its chapters attached, and serif headings that match the logo and films. Mock-ups exist at 1280 and 390. Skip a dark theme until colours are tokens.

## Keep
- The films' own visual language: dark ground #0B0E14, blue/gold/violet/green, Georgia labels, number line with stacked arrows. It is the only distinctive thing on the site, and the page should move towards it.
- Reading measure and size from the first study: lesson text is 16-17 px, capped at 72ch (660 px measured), with good contrast (body text #455b43 on a card = 7.42:1).
- The accessibility base: 3 px focus outline, 44 px targets, forced-colors rules, reduced motion, dashed lines and marker shapes in charts so that colour is not the only carrier.
- The «Первые шаги» example with circles and squares that hold real numbers: the best small illustration on the site and the right model for others.
- The green and cream family and the r· mark. The problem is flat use, not the hue.
- The boundary laboratory map (coloured regions, points, brown boundary): strong, dense and readable at 1280.

## Observations
### V1 [sev 3] #map, 1280/1440/390
The hero says «Нейросеть становится понятнее, когда числа можно менять», but no number on the page can be changed. The card «Заглянем внутрь» is static text with role=img, uses decimals and a negative weight, and is hidden on phones. The rest of the 345 px hero is empty green.
- Evidence: ux2/visual/now-map-1280.jpg, now-map-1440.jpg, now-map-390.jpg; 0 range inputs on #map; src/App.tsx:202; styles.css .hero-equation{display:none} at max-width 560px
- Harm: A new visitor sees a claim and no proof. Guess: this is the main reason the page feels like a brochure and why the owner asked where the new UI is.
- Known: New. The first study replaced the hero button with three entries but left the hero text and picture unchanged by plan (packages.md, r1-w2-app).

### V2 [sev 3] #neuron, #loss, #backprop, #optimizers, #network, #transformer, #vae, #rl, #frontiers, 1280
The first visible slider is 2.4 to 3.5 windows down. Above it stand header, fold, prose, chapter row, film, five film buttons, three to four folds and a prediction. #transformer shows no slider at all in its first chapter; it has number fields.
- Evidence: Clean profile, 1280x900, top of first range input: neuron 3119, loss 2984, backprop 2922, frontiers 2730, network 2588, optimizers 2512, vae 2200, rl 2146 px. On #neuron at 390: 3371 px. Script ux2/visual/fresh.mjs
- Harm: The strongest feature is out of sight. Guess: a teenager or a sceptical coder leaves before touching anything.
- Known: New as a measurement. The first study fixed the order film, prediction, lab on purpose; this does not ask to change that order.

### V3 [sev 3] all 21 pages, 1280
Every page has the same silhouette: small caps line, 41 px title, grey subtitle, white bordered box, white bordered box. #vae, #rl, #gnn and #neuron cannot be told apart until the film at about 770-1180 px. Six pages (#map, #curriculum, #start, #refresh, #practice, #sources) have no picture wider than 200 px.
- Evidence: Contact sheets ux2/visual/s1.jpg, s2.jpg, s3.jpg, s5.jpg; widest-graphic check in wide.mjs returned null for those six pages; document.images.length = 0 on #neuron
- Harm: Monotonous, with no visual memory of where a topic was. Guess: harder to return to a topic and little pull to explore.
- Known: New

### V4 [sev 3] #neuron, #loss, #optimizers, #network, 1280
The film teaches a colour code and the lab below drops it. Neuron film: x₁ blue, x₂ gold, b violet, output green; lab: all sliders and the formula green. MSE film: target green, prediction gold; lab chart: target teal #0e9b8a, prediction indigo #6974ec. Optimizer film: SGD blue, momentum gold; lab: SGD green, momentum orange (Adam is violet in both). Boundary film: class 1 gold; lab: class 1 green.
- Evidence: shots/neuron-1280-02.jpg against -03.jpg; loss-1280-01.jpg against -02.jpg; optimizers-1280-01.jpg; network-1280-05.jpg; animations/neuron/neuron.py:12; foundations_scene.py:48-49,81; src/Foundations.tsx:262-263; src/Experiments.tsx:20
- Harm: The reader must map symbols again by name at the moment of transfer from film to own numbers. Colours are not a site-wide code even inside films (gold is x₂ in one film and the prediction in another), so each lab can only match its own film.
- Known: New

### V5 [sev 2] all lessons with films, 1280 and 390
The film sits on the page as a black hole in a white card. Under it is a blank gap, then five separate white chapter buttons in a 2-column grid with one empty cell; on a phone, five full-width rows. The lower third of most posters is empty and covered by the native control gradient.
- Evidence: shots/neuron-1280-02.jpg, vae-390-01.jpg; blank gap video to chapters 74 px at 1280 and 98 px at 390; from film bottom to last chapter about 222 px at 1280; backprop-animation.css .film-caption min-height 3.2em / 4.8em and .lesson-animation-chapters
- Harm: The most expressive block looks unfinished, and its chapters do not read as a timeline of the film.
- Known: New look problem. The first study introduced the caption line and its reserved height (packages.md, film panel spec) to stop the page from jumping, so the gap is a side effect.

### V6 [sev 3] all pages, 1280
Surfaces do not separate. Page #f7f8f2 and card #fffefa have contrast 1.06:1, the card border 1.26:1. Everything important and unimportant sits in the same white box: a film, one closed fold, a storage note, a quiz. #network has 34 bordered boxes, #neuron 17.
- Evidence: contrast.mjs output; boxed-block count in wide.mjs; shots/network-1280-03.jpg (two near-empty cards that hold one closed fold each: «Как устроен проход сети?», «3D: как обученная сеть изгибает свой ответ», about 97 px tall)
- Harm: No hierarchy: the eye gets no answer to what is the main thing here.
- Known: New. The first study changed text sizes and button ranks, not surfaces.

### V7 [sev 2] all pages; Windows measured, other systems from the code
No web font is loaded. The stack starts with Inter, but there is no @font-face, so Windows shows Segoe UI, formulas are Consolas, the logo Georgia. The stack has no system-ui, so a device without Inter and Segoe UI falls to Arial or its alias.
- Evidence: Empty grep for @font-face; document.fonts.size = 0; rendered faces: h1 Segoe UI Semibold, text Segoe UI, .formula Consolas, .brand-mark Georgia; styles.css:1
- Harm: Default office look and three unrelated voices. The site may look different on each system. The Arial fallback on phones and Macs is inferred, not photographed.
- Known: New

### V8 [sev 2] #neuron, 1280
44 visible buttons and none is filled. «Начать задание», «Применить числа ролика в лаборатории ↓», chapter tabs and «Открыть практику» look the same. The only solid dark block in the window is the current menu item.
- Evidence: fresh.mjs: visibleButtons 44, filled 0; shots/neuron-1280-02.jpg, -03.jpg
- Harm: The next step is not visible inside a lesson, while navigation has the strongest emphasis.
- Known: visual-05 in the first study. It shipped the ranks .primary and .quiet as classes, but on this page nothing uses the filled rank.

### V9 [sev 2] #neuron and other long lessons, 1440 and 1920
Extra width goes to empty boxes. Text stays 660 px, while cards stretch to 1083 px at 1440 and 1150 px at 1920. That leaves 420-490 px of dead space right of every paragraph and a ragged right edge. At 1920 the header spans the full width while the content is centred, so the logo and the menu do not line up (36 px against 234 px).
- Evidence: now-neuron-1920.jpg, now-map-1440.jpg; measured main 1083/1150 px, intro 660 px, sidebar x=234 at 1920
- Harm: Wide screens gain nothing, and the chapter row still takes vertical space.
- Known: New at these widths

### V10 [sev 2] #map, 1280
The second half of the home page is two unrelated card sets. The section «Выберите глубину исследования» has four text cards in three columns, so the fourth stands alone. Seventeen other sections are not shown on the home page at all.
- Evidence: shots/map-1280-01.jpg, map-1280-02.jpg; App.tsx:212-217
- Harm: The scope of the textbook is invisible, and the page ends weakly.
- Known: New

### V11 [sev 2] every lab with sliders, all widths
Each value is shown twice: a green badge above and a number field beside the slider. On #neuron all 6 of 6 controls do this.
- Evidence: shots/neuron-1280-03.jpg, rl-390-02.jpg; fresh.mjs: range 6, twice 6; src/ui.tsx:32
- Harm: Visual noise exactly where the reader should watch the result.
- Known: New

### V12 [sev 2] formulas and tables on all lessons
Formulas are grey-green Consolas lines in a tinted box and look like code: «z = (1)·(0,8) + (2)·(-0,4) + (0,5) = 0,5» with a hyphen for minus. The film shows the same maths in real mathematical type with colours. Tables are 12-13 px with 45 px rows stretched to 870 px, so numbers stand far from their labels.
- Evidence: shots/neuron-1280-03.jpg, network-1280-03.jpg; .data-table .8125rem
- Harm: Maths looks heavier than it is. Guess: beginners take the formula for code.
- Known: New

### V13 [sev 2] source, 42 style files
Values are not a system. Normalised: 38 pixel font sizes plus 5 clamp formulas, 19 radii, 61 spacings, 272 hex colours in CSS and 64 more in .tsx, 24 breakpoint widths, 19 line heights, 7 weights. One page shows 8 to 28 text colours. Real overrides are few: 5 same-selector conflicts, 10 !important, one doubled selector (.overview-hero.overview-hero).
- Evidence: ux2/visual/audit.mjs and audit2.mjs; per-page counts in wide.mjs (#network 28 text colours, 15 backgrounds, 10 radii; #diffusion 21 text sizes)
- Harm: Readers see small inconsistencies: different note boxes in brown, blue, violet and green, and different tabs in Transformer, VAE and Diffusion. Every visual change costs many files.
- Known: visual-08. Only the variables that r1-w1-styles needed were taken, and the check script was deferred because of package.json.

### V14 [sev 1] #transformer, #diffusion, #vae, #word2vec, 1280
The same job has different looks. Selected chapter: solid dark (VAE, GNN), pale blue with outline (Transformer), pale violet (Diffusion). «Попробуйте» is plain text on #neuron and #loss, a blue bar on #transformer and a green bar on #word2vec. Table cells are open lines or a full grid.
- Evidence: ux2/visual/s1.jpg, s3.jpg; shots/transformer-1280-02.jpg
- Harm: The reader relearns the controls in each course.
- Known: New

## Proposals
### visual-P1. Home: replace the static hero with a live neuron on a dark stage [M, obvious] solves V1, V3
Before: green box with a slogan and a frozen card. After, on #map at all widths: a dark stage (#0f1c18, radius 14) with the same headline on the left and one working neuron on the right. It has two weight sliders (inputs 3 and 2, bias 1, whole numbers), three coloured arrows that add up on a number line, and the line «3·2 + 2·(−1) + 1 = 5 → выход 5». «Начать с нуля» is the single filled button, «Найти тему» the second. The other entries become three plain links with a top rule. In the mock-up the first slider is at y=145 at 1280 and y=434 at 390. Pictures: <scratch>/ux2/visual/mock-home-1280.jpg and mock-home-390.jpg; working code in mock.js there.
- Files: 4 files: new src/LiveNeuron.tsx, src/App.tsx (Overview), src/landing.css, tests/ui-css.test.ts (its rows for .hero-equation, .equation-* and .hero-inputs go away with the card). Check tests/landing.test.ts too.
- Check: At 1280, 390 and 320: move both sliders by mouse and by arrow keys. The sum in the picture, the formula line and a hand calculation agree. With weights 1 and -3 the page shows sum -2 and output 0. No text in the picture is under 13 px at 390, and there is no horizontal scroll. One unit test for the sum and output.
- Risk: The arrow picture needs a text alternative: the formula line serves as it, in a polite live region that fires on release only. Two buttons plus sliders make a tall phone hero (627 px in the mock-up).

### visual-P2. One small picture per lesson: home map and lesson header [M, obvious] solves V3, V10
Before: 15 topics are lines of text, and the home page shows four of them in an uneven grid. After: 15 drawings of the real idea (loss: misses as sticks; GAN: two bells; RL: path in a grid) in four data colours. On #map they replace «Выберите глубину исследования» with three rows of five tiles at 1280 and two columns at 390, where the fifth tile spans both. The same picture stands 220 px wide right of the title of each lesson at 900 px and wider. Mock-up: mock-home-1280.jpg, mock-neuron-1280.jpg in ux2/visual.
- Files: 3 files: new src/LessonPicture.tsx (15 inline SVG, about 60 lines, drafts in ux2/visual/mock.js), src/App.tsx, src/landing.css
- Check: Every lesson id in lessonList except the four start pages, #practice and #sources has a picture (a one-line test). Pictures are aria-hidden and the title remains the link text. Look at all 15 at 390 px. Ask one person which picture is which topic.
- Risk: The pictures are schematic. A caption or number inside them would become a claim to verify, so keep them wordless. The transformer and frontiers drawings are the weakest and need a second look.

### visual-P3. New surfaces and type in one style file: serif headings, warm page, white cards, seven sizes [M, obvious] solves V6, V7, V13
Before: Segoe UI Semibold headings, page and card nearly equal. After, on all pages.
Headings: Georgia, "Noto Serif", "PT Serif", serif, weight 400 (already the voice of the logo and the film labels).
Text: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif.
Type scale 13/15/17/20/26/34/44 px, phone titles 34 and 27.
Spacing 4/8/12/16/24/32/48/72. Radii 6 (controls), 14 (cards and stages), full (chips). No shadows except the dialog.
Page #f4f1e8, card #ffffff (contrast between them 1.13 instead of 1.06), sunk #e9efe6, line #d6d3c4, stage #0f1c18.
Ink #14241d (14.3:1 on page), secondary #44564c (6.9), muted #5a6b61 (5.0), accent #1d6b4c (5.7; white on it 6.4), control border #7c8a7f (3.2).
The current menu item becomes a pale row with a 3 px bar instead of a black slab.
- Files: 2 files first: src/styles.css (:root and the base rules), src/landing.css; then tests/ui-css.test.ts where it reads values by name
- Check: Photograph all 21 pages at 1280 and 390 before and after. ui-css.test.ts passes. Text contrast is at least 4.5 everywhere. Two known cases need care: the footer colour #65735b gives 4.47 on the new page and must be darker, and the group title #64705d gives 4.47 on the sunk colour.
- Risk: Course files keep their own green and violet tints until proposal 9, so some notes will look slightly off beside the warm page. Georgia has old-style figures: use it for headings, but set numbers and formulas in the text font with tabular figures (the mock-up still shows Georgia figures). Larger text makes lessons about 5 % longer (estimate).

### visual-P4. Film as one dark stage with its chapters attached [M, obvious] solves V5, V14
Before: black video in a white card, blank gap of 74 px (98 on a phone), five loose white buttons. After: one dark frame with radius 14 holding video, caption line and a single strip of five segments; the current one has a green top line. On a phone the strip shows numbers 1-5 and the name of the current chapter above. About 150 px shorter at 1280 and about 250 px at 390 per film. The page's one filled green control starts the film: «▶ Как смещение включает нейрон · 44 с». Mock-up: mock-neuron-1280.jpg, mock-neuron-390.jpg.
- Files: 2 files: src/LessonAnimation.tsx, src/backprop-animation.css. All films use this component; film files stay as they are.
- Check: On #neuron, #vae and #rl at 1280 and 390: distance from film bottom to the end of the chapters is under 100 px. A running caption does not move the page. Tab reaches the player, then each chapter; each button keeps its full name for a screen reader. Existing animation tests pass.
- Risk: The caption needs a reserved place inside the dark frame, or the page jumps again. The question panel must still open directly below the film. Native player controls must stay reachable next to the large start button.

### visual-P5. #neuron opens with the live neuron instead of a paragraph of numbers [S, obvious] solves V2, V3
Before at 1280: two folds, a five-line paragraph with a worked example, terms, chapter row; first slider at 3119 px. After: title with picture, one-sentence definition, then the same LiveNeuron on a dark stage with the task «Попробуйте получить сумму меньше нуля. Что покажет выход?». The two folds go below it as links. First slider at y=340 at 1280 and y=555 at 390. Film, prediction and full lab keep their order. If it works, the same slot can take one control on #loss, #backprop and #optimizers.
- Files: 3 files: src/Foundations.tsx (NeuronLesson intro), src/App.tsx (place of .lesson-meta), src/landing.css. Reuses LiveNeuron.tsx.
- Check: Clean profile at 1280x900 and 390x844: a slider is inside the first window. The live numbers differ from the numbers of the film question and of the prediction, so no answer is given away. Links from «Первые шаги» still open the welcome block.
- Risk: The definition now relies on the picture for its example; keep the written calculation in the formula line for readers who do not use the sliders. New text, no learner saw it.

### visual-P6. Each lab uses the colours of its own film [M, noticeable] solves V4, V12
Before: five green sliders and a green formula. After: in the neuron lab x₁ and w₁ are blue, x₂ and w₂ gold, b violet, the output green, on slider, table row and formula term alike; on #loss the target is green and the prediction gold; on #optimizers SGD is blue and momentum gold; on the boundary map class 1 is gold.
Light-surface versions of the film colours, contrast on white: #0b6e8f 5.8, #8f5a00 5.8, #6b4fb3 6.2, #1f7044 6.1, error #a8361f 6.5.
Dark-stage versions are the film's own: #72d8ee, #f2c66d, #b3a0e0, #8fd6a3 (all above 7.5 on the stage). The film colours themselves must not go on white: gold gives 1.6.
- Files: 5 files: src/styles.css (four variables), src/ui.tsx (optional tone on Range), src/Foundations.tsx, src/Experiments.tsx, src/BoundaryPlayground.tsx with its CSS
- Check: Place the film poster and the lab side by side for the four lessons: same symbol, same hue. Convert the picture to grey: labels, dashes and marker shapes still tell the series apart. Contrast test covers the five new colours on card and page.
- Risk: Films do not share one code, so promise the match only inside a lesson. Green also means a correct answer in feedback: keep the words «верно» / «ошибка» and use green for output only in data marks. Advanced lessons are not checked.

### visual-P7. Three levels of surface: open text, white card for doing, dark stage for motion [M, noticeable] solves V6, V8, V11, V14
Before: every block is a bordered white box, folds sit alone in tall cards, each value is shown twice and no button leads. After: explanation stands on the page without a box; a card marks a place to act; a fold is a plain row with a hairline, never a card of its own; the badge above a slider disappears when a number field shows the same value; each card has at most one filled button («Начать задание», «Проверить на опыте», «Один шаг»); one look for «Попробуйте» and one look for a selected chapter in all courses.
- Files: About 7 files: src/styles.css (rule .panel:has(> details:only-child) without box and padding), src/range-control.css, src/ActionExercise.tsx and src/PredictionExperiment.tsx (class primary), transformer-course.css, diffusion-course.css, word2vec-lab.css (selected chapter and hint bar)
- Check: #network at 1280: bordered boxes fall from 34 to under 20. #neuron: one filled button per card, no card holds only a closed fold. Changing a number field still updates the slider, and the value is announced once by a screen reader.
- Risk: The output element is linked to the slider for assistive technology: hide it visually only where the number field exists. A wrong primary choice misleads, so decide per card, not by a global rule.

### visual-P8. From 1440 px: chapter list as a right column, header on the content grid [S, noticeable] solves V9
Before: 420-490 px of empty space beside text and a chapter row that eats 60 px of height. After, at 1440 and wider: columns 232 menu / content up to 880 / 200 chapter list, gaps 40; «В этом уроке» is a quiet sticky list at the right with the current part marked. Below 1440 nothing changes. The header uses the same maximum width, so logo and menu align at 1920. Breakpoints for the whole site: 600, 900, 1200, 1440.
- Files: 2 files: src/landing.css (.lesson-outline, .lesson-body grid), src/styles.css (.site-header inner width)
- Check: #neuron, #network and #start at 1440 and 1920: list stays in view, click moves to the part, the anchor is not hidden, keyboard order is unchanged. At 1280 and 390 pictures are identical to before.
- Risk: The outline is one child of a long body: a grid stops margin collapsing between blocks, so spacing must be checked on every page that has an outline. If that breaks two pages, use absolute positioning in the right margin instead. Not built in the mock-up.

### visual-P9. Name the values and move the files in batches; no dark theme now [L, hidden] solves V13, V14
Before: 336 written colours, 38 sizes, 19 radii, 24 breakpoints. After: 11 surface and text colours, 5 data colours, 7 sizes, 8 spacings, 2 radii, 4 breakpoints as variables. Order: shared files first, then the four worst (concept-lessons.css 56 colours, boundary-playground.css 35, network-flow3d.css 33, decision-boundary.css 15), then the rest when touched. Dark theme verdict: not worth it now. There is no prefers-color-scheme rule today, 64 colours sit inside .tsx pictures, and every chart would need a second check. The dark stage gives the character at a tenth of the work (rough estimate). Look again when fewer than 30 loose colours remain.
- Files: 42 style files plus the .tsx files with 64 inline colours, in batches of 4-6; one test beside tests/ui-css.test.ts that counts loose values
- Check: The test holds a ceiling (272 today) that may only go down. Pictures of the touched pages before and after differ only where intended.
- Risk: Much work for little visible gain, so do it after the visible proposals and only with pictures. The earlier plan warned against a full CSS migration at the same time as lesson changes.

### visual-P10. Owner decision: one self-hosted Cyrillic font file [S, noticeable] solves V7
Proposal 3 works with fonts that systems already have. If the owner wants the same face on every device, add one open-licence serif with Cyrillic and even-height figures for headings only, subset to Cyrillic and Latin, served from the site with font-display: swap. Candidates to compare on a real heading and on the numbers 0-9: Literata, Source Serif 4, PT Serif.
- Files: 2: one woff2 in public/, one @font-face rule in src/styles.css
- Check: Rendered face of h1 is the new font on two systems. File size is measured and acceptable to the owner. No request leaves the site. Headings do not jump by more than one line while the font loads.
- Risk: Needs a download and a licence file, so ask the owner first. Licences and file sizes were not checked in this study.

## Not checked
- No real phone, touch screen, Mac, iPhone, Android, Safari or Firefox. The fallback fonts there are read from the font stack, not photographed.
- Hover, focus, disabled and error states were not photographed systematically; dialogs (concept window, search) and the opened code practice were not reviewed.
- 320 px width, 200 % zoom, Windows contrast themes and print were not looked at, either on the site or on the mock-ups.
- Not every slice was opened at full size: advanced, generative and reference pages were judged mostly from reduced contact sheets of their first 1800 px.
- Film and lab colours were compared only for neuron, MSE, optimizers and boundary. Backprop, BCE, activations and all later courses are not compared.
- Mock-ups are static pages with real arithmetic. They are not built in the project, have no screen-reader check, and leave out the last menu groups and the chapter list. The header search shortcut and the «О проекте» link were dropped for space, not as a proposal.
- Proposals 6, 7 and 8 (film colours in labs, surface levels, wide layout) have no full mock-up; their effects are estimates.
- Whether readers understand or like the pictures, colours and dark stage: nobody has watched a learner.
- Mock-up and evidence folder: <scratch>/ux2/visual/ (mock-home-1280.jpg, mock-home-390.jpg, mock-neuron-1280.jpg, mock-neuron-390.jpg, mock-neuron-1280-negative.jpg, now-*.jpg, audit.mjs, audit2.mjs, contrast.mjs, fresh.mjs, wide.mjs).
