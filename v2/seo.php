<?php
/* Страницы для поисковиков: /aa-<город>/, /gruppa/<id>/, /sitemap.xml.
   Обычный HTML без скриптов: поисковик видит адреса и расписание сразу.
   Данные — те же, что правятся в админке (content/schedule.json, contacts.json). */
declare(strict_types=1);
const SITE = 'https://aa25.ru';
const DAYS = [1 => 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const SCHEMA_DAYS = [1 => 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CITY_SLUG = ['Владивосток' => 'vladivostok', 'Артём' => 'artem', 'Находка' => 'nakhodka', 'Уссурийск' => 'ussuriysk',
    'Дальнегорск' => 'dalnegorsk', 'Большой Камень' => 'bolshoy-kamen', 'Краскино' => 'kraskino'];
const SETTLEMENT = ['Краскино' => 'пгт'];

function h($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function load_json(string $n): array { $d = json_decode((string)@file_get_contents(__DIR__ . '/content/' . $n . '.json'), true); return is_array($d) ? $d : []; }
function slug(string $city): string {
    if (isset(CITY_SLUG[$city])) return CITY_SLUG[$city];
    $t = ['а'=>'a','б'=>'b','в'=>'v','г'=>'g','д'=>'d','е'=>'e','ё'=>'e','ж'=>'zh','з'=>'z','и'=>'i','й'=>'y','к'=>'k','л'=>'l','м'=>'m','н'=>'n','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t','у'=>'u','ф'=>'f','х'=>'kh','ц'=>'ts','ч'=>'ch','ш'=>'sh','щ'=>'sch','ы'=>'y','э'=>'e','ю'=>'yu','я'=>'ya','ь'=>'','ъ'=>''];
    return trim(preg_replace('~[^a-z0-9]+~', '-', strtr(mb_strtolower($city), $t)), '-');
}
function plural(int $n, string $one, string $few, string $many): string { $m = $n % 100; $k = $n % 10; return $n . ' ' . ($m > 10 && $m < 20 ? $many : ($k === 1 ? $one : ($k >= 2 && $k <= 4 ? $few : $many))); }
/* «в Находке», но «во Владивостоке» */
function v(string $in): string { return (preg_match('~^[ВвФф][^аеёиоуыэюяАЕЁИОУЫЭЮЯ]~u', $in) ? 'во ' : 'в ') . $in; }
function place(string $city): string { return (SETTLEMENT[$city] ?? 'г.') . ' ' . $city; }

$S = load_json('schedule'); $C = load_json('contacts');
$cities = []; foreach ($S['cities'] ?? [] as $c) $cities[$c['name']] = $c;
$groups = []; foreach ($S['groups'] ?? [] as $g) if (empty($g['hidden']) && isset($cities[$g['city'] ?? ''])) $groups[$g['id']] = $g;
$addr = []; foreach ($S['addresses'] ?? [] as $a) $addr[$a['id']] = $a;
$meet = []; foreach ($S['meetings'] ?? [] as $m) if (isset($groups[$m['group'] ?? ''])) $meet[$m['group']][] = $m;
foreach ($meet as &$ms) usort($ms, fn($a, $b) => [$a['day'], $a['time']] <=> [$b['day'], $b['time']]); unset($ms);
$phone = null; foreach ($C['phones'] ?? [] as $p) if (empty($p['hidden'])) { $phone = $p; break; }
/* телефон города, если есть; иначе — общий */
function city_phone(array $C, string $city, ?array $def): ?array { foreach ($C['phones'] ?? [] as $p) if (empty($p['hidden']) && trim((string)$p['label']) === $city) return $p; return $def; }

/* ---------- sitemap.xml ---------- */
if (isset($_GET['sitemap'])) {
    header('Content-Type: application/xml; charset=utf-8');
    $mod = date('Y-m-d', (int)@filemtime(__DIR__ . '/content/schedule.json'));
    $urls = [SITE . '/', SITE . '/cities/'];
    foreach ($cities as $n => $c) if (array_filter($groups, fn($g) => $g['city'] === $n)) $urls[] = SITE . '/' . slug($n) . '/';
    foreach ($groups as $id => $g) $urls[] = SITE . '/gruppa/' . $id . '/';
    $urls[] = SITE . '/privacy.html';
    echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
    foreach ($urls as $u) echo '<url><loc>' . h($u) . '</loc><lastmod>' . $mod . '</lastmod></url>' . "\n";
    echo '</urlset>';
    exit;
}

/* ---------- общие куски ---------- */
function place_ld(array $g, array $ms, array $addr): array {
    $a = null; foreach ($ms as $m) if (!empty($m['address']) && isset($addr[$m['address']])) { $a = $addr[$m['address']]; break; }
    $ld = ['@type' => 'Place', 'name' => 'Группа Анонимных Алкоголиков «' . $g['name'] . '», ' . $g['city'], 'url' => SITE . '/gruppa/' . $g['id'] . '/'];
    if ($a) $ld['address'] = ['@type' => 'PostalAddress', 'streetAddress' => $a['address'], 'addressLocality' => $g['city'], 'addressRegion' => 'Приморский край', 'addressCountry' => 'RU'];
    $oh = [];
    foreach ($ms as $m) { $t = $m['time']; [$hh, $mm] = array_map('intval', explode(':', $t)); $oh[] = ['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => SCHEMA_DAYS[(int)$m['day']] ?? 'Monday', 'opens' => $t, 'closes' => sprintf('%02d:%02d', ($hh + 1) % 24, $mm)]; }
    if ($oh) $ld['openingHoursSpecification'] = $oh;
    if (!empty($g['phone'])) $ld['telephone'] = $g['phone'];
    return $ld;
}

/* ---------- страницы городов (дизайн cities.css) ---------- */
date_default_timezone_set('Asia/Vladivostok');
const MONTHS = [1 => 'января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
/* те же правила, что в script-1.js (Schedule.occurs / Schedule.status) */
function occurs(array $m, DateTimeImmutable $d): bool { return (int)$m['day'] === (int)$d->format('N') && !($m['group'] === 'vost' && (int)$d->format('j') > 28); }
function is_open(array $m, array $g, DateTimeImmutable $d): bool {
    $day = (int)$d->format('j'); $nth = intdiv($day - 1, 7) + 1; $last = $d->modify('+7 days')->format('n') !== $d->format('n');
    if (!empty($g['allOpen'])) return true;
    if ($m['group'] === 'prim' && $last) return true;
    if ($m['group'] === 'vost') return $nth === 1 || $nth === 3;
    if ($m['group'] === 'bereg') return $nth === 4;
    if ($m['group'] === 'preo' && $d->format('N') === '6' && $last) return true;
    return false;
}
function day_label(DateTimeImmutable $d, DateTimeImmutable $today): string {
    $n = (int)$today->diff($d)->format('%a'); $dm = $d->format('j') . ' ' . MONTHS[(int)$d->format('n')];
    return ($n === 0 ? 'Сегодня' : ($n === 1 ? 'Завтра' : DAYS[(int)$d->format('N')])) . ', ' . $dm;
}
function upcoming(array $ms, DateTimeImmutable $today, int $days = 7): array {
    $out = [];
    for ($i = 0; $i < $days; $i++) { $d = $today->modify("+$i days"); $list = array_values(array_filter($ms, fn($m) => occurs($m, $d))); usort($list, fn($a, $b) => strcmp($a['time'], $b['time'])); foreach ($list as $m) $out[] = [$d, $m, (new DateTimeImmutable($d->format('Y-m-d') . ' ' . $m['time']))->getTimestamp()]; }
    return $out;
}
function tel(string $s): string { return 'tel:' . preg_replace('~[^\d+]~', '', $s); }
function icon(string $k): string {
    $p = ['schedule' => '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h3m3 0h3"/>',
        'newcomer' => '<path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h9A1.5 1.5 0 0 1 17 4.5V21M3 21h18m-3-14 3 1.2V21M13.5 12.5h.01"/>',
        'online' => '<rect x="3" y="5" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
        'phone' => '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
        'menu' => '<path d="M4 6h16M4 12h16M4 18h16"/>'][$k];
    return '<span data-mobile-icon aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' . $p . '</svg></span>';
}
function city_shell(array $o): void {
    /* $o: title, desc, canon, img, ld, phone, here (slug|''), main, schedHref, firstHref */
    header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-cache');
    $p = $o['phone']; $ldj = json_encode(['@context' => 'https://schema.org'] + $o['ld'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $img = '/assets/images/cities/' . $o['img'];
    echo '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1c3b7d">'
      . '<title>' . h($o['title']) . '</title><meta name="description" content="' . h($o['desc']) . '"><link rel="canonical" href="' . h($o['canon']) . '">'
      . '<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="' . h($o['title']) . '"><meta property="og:description" content="' . h($o['desc']) . '"><meta property="og:url" content="' . h($o['canon']) . '"><meta property="og:image" content="' . SITE . $img . '.jpg">'
      . '<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png"><link rel="stylesheet" href="/assets/styles/fonts.css"><link rel="stylesheet" href="/assets/styles/cities.css?v=20261206d">'
      . '<script type="application/ld+json">' . $ldj . '</script></head>'
      . '<body class="city-site" style="--hero:url(' . $img . '.jpg);--hero-m:url(' . $img . '-m.jpg)">'
      . '<a class="city-skip" href="#city-main">Перейти к содержимому</a>'
      . '<header class="city-header"><div class="city-wrap city-header-row">'
      . '<a class="city-brand" href="/" aria-label="Анонимные Алкоголики Приморского края — на главную"><img src="/assets/images/image-821b70e8bd1e.png" width="48" height="48" alt=""><span><span class="city-brand-name">Анонимные Алкоголики</span><small>Приморский край</small></span></a>'
      . '<nav class="city-nav" aria-label="Разделы страницы"><a href="' . $o['schedHref'] . '">Собрания</a><a href="' . $o['firstHref'] . '">Впервые здесь</a><a href="/#online">Онлайн</a><a href="/#family">Близким</a></nav>'
      . ($p ? '<div class="city-header-contact"><a href="' . h($p['href']) . '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>' . h($p['value']) . '</a><span>' . h(preg_replace('~,.*$~u', '', (string)$p['label'])) . ' · <a href="/#phones">Все контакты →</a></span></div>' : '')
      . '</div></header><main id="city-main">' . $o['main'] . '</main>'
      . '<footer class="city-footer"><div class="city-wrap">'
      . '<nav class="city-footer-links" aria-label="Разделы сайта"><a href="/">Главная</a><a href="/cities/">Все города</a><a href="/#schedule">Расписание края</a><a href="/#calendar">События</a><a href="/#library">Литература</a><a href="/#speakers">Спикерские</a><a href="/#about">Об АА</a><a href="/#phones">Контакты</a></nav>'
      . '<div>Почта содружества: aavladivostock@yandex.ru. Служба переписки АА России: perepiska@rsoaa.ru.</div>'
      . '<div class="city-footer-legal">Оператор сайта: Фонд поддержки движения анонимных алкоголиков «Единство». <a href="/privacy.html">Политика обработки персональных данных</a></div>'
      . '</div></footer>'
      . '<nav class="mobile-nav" aria-label="Быстрые действия"><a href="' . $o['schedHref'] . '">' . icon('schedule') . 'Собрания</a><a href="' . $o['firstHref'] . '">' . icon('newcomer') . 'Впервые</a><a href="/#online">' . icon('online') . 'Онлайн</a>'
      . ($p ? '<a href="' . h($p['href']) . '">' . icon('phone') . 'Позвонить</a>' : '<a href="/#phones">' . icon('phone') . 'Позвонить</a>')
      . '<button type="button" class="nav-more" aria-controls="site-menu" aria-expanded="false">' . icon('menu') . 'Меню</button></nav>'
      . '<dialog id="site-menu" class="site-menu" aria-labelledby="site-menu-title"><div class="site-menu-head"><h2 id="site-menu-title">Разделы сайта</h2><form method="dialog"><button type="submit" aria-label="Закрыть меню">×</button></form></div><nav>'
      . '<a href="/cities/">Все города</a><a href="/">Главная</a><a href="/#schedule">Расписание края</a><a href="/#family">Близким</a><a href="/#calendar">События</a><a href="/#library">Литература</a><a href="/#speakers">Спикерские</a><a href="/#about">Об АА</a><a href="/#phones">Контакты</a></nav></dialog>'
      . '<script src="/assets/scripts/city-page.js?v=20261206b" defer></script></body></html>';
    exit;
}
function meeting_row(array $m, array $g, DateTimeImmutable $d, int $ts, array $addr, string $city, string $nameHref = ''): string {
    $nameHref = $nameHref ?: '#g-' . $g['id'];
    $f = $m['format'] ?? 'in'; $open = is_open($m, $g, $d);
    $x = '<article class="city-meeting" data-start="' . $ts . '" data-format="' . h($f) . '"><time datetime="' . $d->format('Y-m-d') . 'T' . h($m['time']) . ':00+10:00">' . h($m['time']) . '</time><div class="city-meeting-info">'
       . '<h3><a href="' . h($nameHref) . '">«' . h($g['name']) . '»</a></h3>';
    if ($f === 'online') $x .= '<p class="city-muted">Онлайн' . (!empty($m['platform']) ? ' · ' . h($m['platform']) : '') . '</p>';
    elseif (!empty($m['address']) && isset($addr[$m['address']])) $x .= '<p class="city-muted">' . h(place($city) . ', ' . $addr[$m['address']]['address']) . '</p>';
    $x .= '<p class="city-format' . ($open ? ' is-open' : '') . '">' . ($open ? 'Открытое' : 'Закрытое') . ' собрание' . ($f === 'hybrid' ? ' · очно и онлайн' : '') . '</p>';
    if (in_array('женская', $g['tags'] ?? [], true)) $x .= '<p class="city-meeting-note">Женская группа</p>';
    $note = trim((string)($m['note'] ?? ''));
    if ($note !== '' && !preg_match('~^(открытое|закрытое) собрание\.?$~iu', $note)) $x .= '<p class="city-meeting-note">' . h($note) . '</p>';
    $x .= '</div><div class="city-meeting-actions">';
    if (!empty($m['link']) && preg_match('~^https://~', $m['link'])) $x .= '<a class="city-inline" href="' . h($m['link']) . '" rel="noopener" target="_blank">Подключиться</a>';
    return $x . '</div></article>';
}

/* ---------- каталог /cities/ ---------- */
if (isset($_GET['cities'])) {
    $today = new DateTimeImmutable('today'); $now = time(); $cards = ''; $ld = ['@type' => 'ItemList', 'name' => 'Анонимные Алкоголики в городах Приморского края', 'itemListElement' => []]; $i = 0;
    foreach ($cities as $n => $c) {
        $list = array_filter($groups, fn($g) => $g['city'] === $n); if (!$list) continue;
        $ms = []; foreach ($list as $g) foreach ($meet[$g['id']] ?? [] as $m) $ms[] = $m;
        $next = null; foreach (upcoming(array_filter($ms, fn($m) => ($m['format'] ?? 'in') !== 'online'), $today, 8) as $u) if ($u[2] + 3600 > $now) { $next = $u; break; }
        $days = array_unique(array_map(fn($m) => (int)$m['day'], array_filter($ms, fn($m) => ($m['format'] ?? 'in') !== 'online'))); sort($days);
        $cp = city_phone($C, $n, $phone); $s = slug($n);
        $cards .= '<li class="city-card"><h2><a href="/' . $s . '/">' . h($n) . '</a></h2>'
            . ($next ? '<p class="city-card-date">' . h(($next[2] <= $now ? 'Идёт сейчас' : day_label($next[0], $today)) . ' · ' . $next[1]['time']) . '</p><p class="city-muted">«' . h($groups[$next[1]['group']]['name']) . '»</p>' : '<p class="city-card-date">Смотрите онлайн-собрания</p>')
            . '<p class="city-card-count">' . plural(count($list), 'группа', 'группы', 'групп') . ', ' . plural(count($ms), 'собрание', 'собрания', 'собраний') . ' в неделю</p>'
            . ($days ? '<p class="city-card-count">Очно: ' . implode(', ', array_map(fn($d) => ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'][$d], $days)) . '</p>' : '')
            . '<div class="city-card-actions"><a class="city-inline" href="/' . $s . '/">Собрания и адреса</a>' . ($cp ? '<a class="city-button secondary" href="' . h($cp['href']) . '" aria-label="Позвонить, ' . h($n) . ', ' . h($cp['value']) . '">Позвонить</a>' : '') . '</div></li>';
        $ld['itemListElement'][] = ['@type' => 'ListItem', 'position' => ++$i, 'url' => SITE . '/' . $s . '/', 'name' => 'Анонимные Алкоголики ' . v($c['in'] ?? $n)];
    }
    $main = '<section class="city-hero city-hero-index"><div class="city-wrap city-hero-copy"><h1>Собрания АА в Приморье</h1><p>Выберите свой город: там расписание на неделю, адреса с подсказкой, как найти вход, и телефон, по которому можно спросить о первой встрече.</p><div class="city-actions"><a class="city-button secondary" href="/#newcomer">Я в первый раз</a></div></div></section>'
        . '<div class="city-wrap city-body" id="goroda"><ul class="city-directory">' . $cards . '</ul>'
        . '<aside class="city-help-strip"><div>Нет собрания рядом? Можно присоединиться из дома или позвонить нам.</div><div class="city-actions"><a class="city-button" href="/#online">Собрания онлайн</a>' . ($phone ? '<a class="city-button secondary" href="' . h($phone['href']) . '">' . h($phone['value']) . '</a>' : '') . '</div></aside></div>';
    city_shell(['title' => 'Анонимные Алкоголики в Приморье — собрания АА по городам', 'desc' => 'Группы Анонимных Алкоголиков в Приморском крае: Владивосток, Артём, Находка, Уссурийск, Дальнегорск, Большой Камень, Краскино. Расписание, адреса, телефоны. Бесплатно и анонимно.',
        'canon' => SITE . '/cities/', 'img' => 'vladivostok', 'ld' => $ld, 'phone' => $phone, 'main' => $main, 'schedHref' => '#goroda', 'firstHref' => '/#newcomer']);
}

/* ---------- страница города /<slug>/ ---------- */
if (isset($_GET['city'])) {
    $name = null; foreach ($cities as $n => $c) if (slug($n) === $_GET['city']) $name = $n;
    $list = $name ? array_filter($groups, fn($g) => $g['city'] === $name) : [];
    if (!$list) { header('Location: ' . SITE . '/cities/', true, 302); exit; }
    $s = slug($name); $in = $cities[$name]['in'] ?? $name; $where = v($in); $own = city_phone($C, $name, null); $cp = $own ?: $phone;
    $ms = []; foreach ($list as $g) foreach ($meet[$g['id']] ?? [] as $m) $ms[] = $m;
    $today = new DateTimeImmutable('today'); $now = time(); $up = upcoming($ms, $today);
    /* ближайшее очное */
    $next = null; foreach (upcoming(array_filter($ms, fn($m) => ($m['format'] ?? 'in') !== 'online'), $today, 8) as $u) if ($u[2] + 3600 > $now) { $next = $u; break; }
    $nextHtml = $next ? '<div class="city-next-date"><p>Ближайшее очное собрание</p><strong id="next-when">' . h(($next[2] <= $now ? 'Идёт сейчас' : day_label($next[0], $today)) . ' · ' . $next[1]['time']) . '</strong></div>'
        . '<div class="city-meeting-info" id="next-info"><h3>«' . h($groups[$next[1]['group']]['name']) . '»</h3><p class="city-muted">' . h(isset($addr[$next[1]['address']]) ? place($name) . ', ' . $addr[$next[1]['address']]['address'] : '') . '</p></div>'
        . '<div class="city-meeting-actions"><a class="city-button secondary" id="next-go" href="#g-' . h($next[1]['group']) . '">Как пройти</a></div>'
        : '<p>Очных собраний в ближайшие дни нет.</p><a class="city-inline" href="/#online">Выбрать онлайн-собрание</a>';
    /* неделя */
    $week = ''; $cur = null;
    foreach ($up as [$d, $m, $ts]) {
        if ($cur !== $d->format('Y-m-d')) { if ($cur !== null) $week .= '</section>'; $cur = $d->format('Y-m-d'); $week .= '<section class="city-day' . ($cur === $today->format('Y-m-d') ? ' is-today' : '') . '"><h3>' . h(day_label($d, $today)) . '</h3>'; }
        $week .= meeting_row($m, $groups[$m['group']], $d, $ts, $addr, $name);
    }
    if ($cur !== null) $week .= '</section>'; else $week = '<p class="city-muted">В ближайшие семь дней встреч нет. Посмотрите онлайн-собрания.</p>';
    /* онлайн в городе */
    $onl = ''; foreach ($ms as $m) if (($m['format'] ?? 'in') !== 'in' && !empty($m['link'])) $onl .= '<li>«' . h($groups[$m['group']]['name']) . '», ' . mb_strtolower(DAYS[(int)$m['day']]) . ' ' . h($m['time']) . ($m['format'] === 'hybrid' ? ' (очно и онлайн)' : '') . ' — <a href="' . h($m['link']) . '" rel="noopener" target="_blank">подключиться</a></li>';
    /* Ал-Анон в городе */
    $al = ''; foreach ($C['alanon'] ?? [] as $a) if (empty($a['hidden']) && ($a['city'] ?? '') === $name) $al .= '<li>' . h($a['name']) . ', ' . h($a['address']) . ($a['when'] ? ' — ' . h($a['when']) : '') . '</li>';
    /* адреса групп */
    $places = ''; $ld = ['@type' => 'ItemList', 'name' => 'Группы Анонимных Алкоголиков ' . $where, 'itemListElement' => []]; $i = 0;
    foreach ($list as $g) {
        $gm = $meet[$g['id']] ?? []; $ads = array_values(array_unique(array_filter(array_column(array_filter($gm, fn($m) => ($m['format'] ?? 'in') !== 'online'), 'address'))));
        $whenTxt = implode(', ', array_map(fn($m) => mb_strtolower(['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'][(int)$m['day']]) . ' ' . $m['time'] . (($m['format'] ?? 'in') === 'online' ? ' (онлайн)' : ''), $gm));
        $places .= '<article class="city-place-card" id="g-' . h($g['id']) . '"><h3>«' . h($g['name']) . '»' . (in_array('женская', $g['tags'] ?? [], true) ? ' · женская группа' : '') . '</h3>';
        foreach ($ads as $k) if (isset($addr[$k])) $places .= '<p class="addr">' . h(place($name) . ', ' . $addr[$k]['address']) . '</p>' . (!empty($addr[$k]['entrance']) ? '<p class="entry">Как пройти: ' . h($addr[$k]['entrance']) . '</p>' : '');
        if (!$ads) $places .= '<p class="addr">Собрания онлайн</p>';
        $places .= '<p class="when">' . h($whenTxt) . '</p><div class="city-actions">';
        if (!empty($g['map']) && preg_match('~^https://~', $g['map'])) $places .= '<a class="city-inline" href="' . h($g['map']) . '" rel="noopener" target="_blank">Маршрут в 2ГИС</a>';
        if (!empty($g['phone'])) $places .= '<a class="city-inline" href="' . h(tel($g['phone'])) . '">' . h($g['phone']) . '</a>';
        $places .= '<a class="city-inline" href="/gruppa/' . h($g['id']) . '/">Страница группы</a></div>';
        if (!empty($g['photos'][0])) $places .= '<img src="/' . h(ltrim($g['photos'][0], '/')) . '" alt="Вход к месту собраний группы «' . h($g['name']) . '»" loading="lazy" data-zoom>';
        $places .= '</article>';
        $ld['itemListElement'][] = ['@type' => 'ListItem', 'position' => ++$i, 'item' => place_ld($g, $gm, $addr)];
    }
    $other = ''; foreach ($cities as $n => $c) if ($n !== $name && array_filter($groups, fn($g) => $g['city'] === $n)) $other .= '<li><a href="/' . slug($n) . '/">' . h($n) . '</a></li>';
    $cnt = count($ms); $Where = mb_strtoupper(mb_substr($where, 0, 1)) . mb_substr($where, 1);
    $main = '<section class="city-hero"><div class="city-wrap city-hero-copy"><a class="city-back" href="/cities/">← Все города</a>'
        . '<h1>Анонимные Алкоголики <span>' . h($where) . '</span></h1>'
        . '<p>Если вы хотите бросить пить, можно начать с одной встречи. Приходите без записи. Участие бесплатное, можно просто послушать.</p>'
        . '<p class="city-lead-facts">' . h($Where) . ' ' . plural(count($list), 'группа', 'группы', 'групп') . ', ' . plural($cnt, 'собрание', 'собрания', 'собраний') . ' в неделю.</p>'
        . '<div class="city-actions"><a class="city-button" href="#sobraniya">Расписание собраний</a><a class="city-button secondary" href="#vpervye">Я в первый раз</a>' . ($cp ? '<a class="city-inline" href="' . h($cp['href']) . '">' . h($cp['value']) . '</a>' : '') . '</div></div></section>'
        . '<section class="city-next" aria-label="Ближайшее собрание"><div class="city-wrap city-next-inner">' . $nextHtml . '</div></section>'
        . '<div class="city-wrap city-body"><div class="city-layout">'
        . '<section class="city-panel city-schedule" id="sobraniya"><h2>Расписание на неделю</h2><p class="city-muted">Время владивостокское. Собрание длится около часа.</p><div class="city-results" id="week" data-today="' . $today->format('Y-m-d') . '">' . $week . '</div>'
        . '<details class="city-faq"><summary>Что значит «открытое» или «закрытое»?</summary><p>Открытые собрания доступны всем, в том числе близким. Закрытые — для тех, кто сам хочет бросить пить.</p></details>'
        . (!empty($S['verified']) ? '<p class="city-data-note">Расписание сверено: ' . h($S['verified']) . '</p>' : '') . '</section>'
        . '<div class="city-side">'
        . '<section class="city-panel city-first" id="vpervye"><h2>Впервые на собрании?</h2><p>Можно прийти за десять минут и сказать, что вы здесь впервые. Участники подскажут, куда пройти.</p>'
        . '<details class="city-faq"><summary>Что будет на встрече?</summary><p>Участники по очереди делятся опытом трезвой жизни. Говорить не обязательно — можно просто послушать.</p></details>'
        . '<details class="city-faq"><summary>Нужно ли платить или называть фамилию?</summary><p>Нет. Участие бесплатное, можно представиться любым именем. Участники берегут анонимность друг друга.</p></details>'
        . '<details class="city-faq"><summary>Можно ли прийти с близким?</summary><p>Да, на открытое собрание. Для родственников есть отдельные семейные группы Ал-Анон.</p></details>'
        . '<a class="city-inline" href="/#newcomer">Подробнее о первой встрече</a></section>'
        . '<section class="city-panel city-contact"><h2>Хотите сначала поговорить?</h2><p>' . ($own ? 'Ответит участник АА. Можно спросить, какую встречу выбрать и как найти вход.' : 'Позвоните на телефон АА во Владивостоке — подскажут, как связаться с местной группой.') . '</p>'
        . ($cp ? '<a class="city-button" href="' . h($cp['href']) . '">' . h($cp['value']) . '</a>' : '') . '</section>'
        . '</div></div>'
        . '<h2 class="city-section-title" id="adresa">Адреса групп и как пройти</h2><div class="city-places">' . $places . '</div>'
        . '<div class="city-more">'
        . '<section class="city-panel city-online"><h2>Собрания онлайн</h2><p class="city-muted">Если удобнее из дома — каждый день есть собрания по ссылке.</p>' . ($onl ? '<ul class="city-family">' . $onl . '</ul>' : '') . '<a class="city-inline" href="/#online">Все онлайн-собрания</a></section>'
        . '<section class="city-panel city-family"><h2>Если пьёт близкий</h2><p>Помощь есть и для родственников — семейные группы Ал-Анон.</p>' . ($al ? '<ul>' . $al . '</ul>' : '') . '<a class="city-inline" href="/#family">Подробнее для близких</a></section>'
        . '</div>'
        . '<h2 class="city-section-title">Другие города Приморья</h2><ul class="city-other">' . $other . '</ul></div>';
    city_shell(['title' => 'Анонимные Алкоголики (АА) ' . $name . ' — адреса групп и расписание собраний',
        'desc' => 'АА ' . $where . ': ' . plural(count($list), 'группа', 'группы', 'групп') . ' Анонимных Алкоголиков, адреса, как пройти, расписание собраний на неделю. Бесплатно и анонимно.' . ($cp ? ' Телефон: ' . $cp['value'] . '.' : ''),
        'canon' => SITE . '/' . $s . '/', 'img' => $s, 'ld' => $ld, 'phone' => $cp, 'main' => $main, 'schedHref' => '#sobraniya', 'firstHref' => '#vpervye']);
}

/* ---------- страница группы /gruppa/<id>/ — в том же виде, что и город ---------- */
if (isset($_GET['group'])) {
    $g = $groups[(string)$_GET['group']] ?? null;
    if (!$g) { header('Location: ' . SITE . '/cities/', true, 302); exit; }
    date_default_timezone_set('Asia/Vladivostok');
    $name = $g['city']; $s = slug($name); $in = $cities[$name]['in'] ?? $name; $own = city_phone($C, $name, null); $cp = $own ?: $phone; $ms = $meet[$g['id']] ?? [];
    $ads = array_values(array_unique(array_filter(array_column(array_filter($ms, fn($m) => ($m['format'] ?? 'in') !== 'online'), 'address'))));
    $first = $ads && isset($addr[$ads[0]]) ? $addr[$ads[0]] : null;
    $today = new DateTimeImmutable('today'); $now = time();
    $rows = ''; $cur = null;
    foreach (upcoming($ms, $today, 14) as [$d, $m, $ts]) {
        if ($cur !== $d->format('Y-m-d')) { if ($cur !== null) $rows .= '</section>'; $cur = $d->format('Y-m-d'); $rows .= '<section class="city-day' . ($cur === $today->format('Y-m-d') ? ' is-today' : '') . '"><h3>' . h(day_label($d, $today)) . '</h3>'; }
        $rows .= meeting_row($m, $g, $d, $ts, $addr, $name, '/' . $s . '/#g-' . $g['id']);
    }
    if ($cur !== null) $rows .= '</section>';
    $where = '';
    foreach ($ads as $k) if (isset($addr[$k])) $where .= '<p class="addr">' . h(place($name) . ', ' . $addr[$k]['address']) . '</p>' . (!empty($addr[$k]['entrance']) ? '<p class="entry">Как пройти: ' . h($addr[$k]['entrance']) . '</p>' : '');
    if (!$ads) $where = '<p class="addr">Собрания онлайн</p>';
    $act = '<div class="city-actions">' . (!empty($g['map']) && preg_match('~^https://~', $g['map']) ? '<a class="city-button" href="' . h($g['map']) . '" rel="noopener" target="_blank">Маршрут в 2ГИС</a>' : '')
        . (!empty($g['phone']) ? '<a class="city-button secondary" href="' . h(tel($g['phone'])) . '">Телефон группы ' . h($g['phone']) . '</a>' : '') . '</div>';
    $about = ''; foreach ($g['about'] ?? [] as $pp) if (trim((string)$pp) !== '') $about .= '<p>' . h($pp) . '</p>';
    $photos = ''; foreach (array_slice($g['photos'] ?? [], 0, 4) as $ph) $photos .= '<img src="/' . h(ltrim($ph, '/')) . '" alt="Вход к месту собраний группы «' . h($g['name']) . '»" loading="lazy" data-zoom>';
    $main = '<section class="city-hero city-hero-group"><div class="city-wrap city-hero-copy"><a class="city-back" href="/' . $s . '/">← Все группы ' . h(v($in)) . '</a>'
        . '<h1>Группа «' . h($g['name']) . '»</h1><p>Анонимные Алкоголики ' . h(v($in)) . (in_array('женская', $g['tags'] ?? [], true) ? ' · женская группа' : '') . '</p></div></section>'
        . '<div class="city-wrap city-body"><div class="city-layout">'
        . '<section class="city-panel city-schedule" id="sobraniya"><h2>Где и когда</h2><div class="city-group-where">' . $where . $act . '</div>'
        . ($photos ? '<div class="city-group-photos">' . $photos . '</div>' : '')
        . '<h3 class="city-subtitle">Ближайшие две недели</h3><div class="city-results" id="week" data-today="' . $today->format('Y-m-d') . '">' . ($rows ?: '<p class="city-muted">Собраний в ближайшие две недели нет.</p>') . '</div>'
        . '<p class="city-data-note">Время владивостокское. Собрание длится около часа.</p>' . ($about ? '<div class="city-group-about">' . $about . '</div>' : '') . '</section>'
        . '<div class="city-side">'
        . '<section class="city-panel city-first" id="vpervye"><h2>Впервые на собрании?</h2><p>Можно прийти за десять минут и сказать, что вы здесь впервые. Участие бесплатное, говорить не обязательно.</p><a class="city-inline" href="/#newcomer">Как проходит первая встреча</a></section>'
        . '<section class="city-panel city-contact"><h2>Хотите сначала поговорить?</h2><p>Ответит участник АА: подскажет, как найти вход и какую встречу выбрать.</p>' . ($cp ? '<a class="city-button" href="' . h($cp['href']) . '">' . h($cp['value']) . '</a>' : '') . '</section>'
        . '<section class="city-panel"><h2>Другие группы</h2><p>Все собрания и адреса ' . h(v($in)) . ' — на странице города.</p><a class="city-inline" href="/' . $s . '/">АА ' . h(v($in)) . '</a></section>'
        . '</div></div></div>';
    city_shell(['title' => 'Группа АА «' . $g['name'] . '» — ' . $name . ($first ? ', ' . $first['address'] : '') . ' | Анонимные Алкоголики',
        'desc' => 'Группа Анонимных Алкоголиков «' . $g['name'] . '», ' . place($name) . ($first ? ', ' . $first['address'] : '') . '. Расписание собраний, как пройти. Бесплатно и анонимно.',
        'canon' => SITE . '/gruppa/' . $g['id'] . '/', 'img' => $s, 'ld' => place_ld($g, $ms, $addr), 'phone' => $cp, 'main' => $main, 'schedHref' => '#sobraniya', 'firstHref' => '#vpervye']);
}
header('Location: ' . SITE . '/', true, 302);
