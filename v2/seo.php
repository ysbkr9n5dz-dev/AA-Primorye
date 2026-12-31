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
require_once __DIR__ . '/admin/lib.php'; // consent_publish: личные номера — только по действующему согласию
function load_json(string $n): array { $d = json_decode((string)@file_get_contents(__DIR__ . '/content/' . $n . '.json'), true); return is_array($d) ? consent_publish($n, $d, 'seo') : []; }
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
    if (!empty($g['phone'])) $ld['telephone'] = trim(explode(',', $g['phone'])[0]);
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
/* Шапка, подвал, нижняя панель и меню — берутся прямо с главной (index.html),
   чтобы меню на всех страницах было одно: поменяли на главной — поменялось везде. */
function site_chrome(): array {
    static $c = null; if ($c) return $c;
    $html = (string)@file_get_contents(__DIR__ . '/index.html');
    $grab = function (string $re) use ($html): string { return preg_match($re, $html, $m) ? $m[0] : ''; };
    $abs = fn(string $x): string => preg_replace(['~href="#top"~', '~href="#~', '~(src|href)="(?!/|https?:|tel:|mailto:|#)~'], ['href="/"', 'href="/#', '$1="/'], $x);
    preg_match_all('~<link rel="stylesheet" href="assets/styles/[^"]+">|<link href="assets/styles/[^"]+" rel="stylesheet">~', $html, $css);
    $c = ['css' => implode('', array_map($abs, $css[0])),
        'header' => $abs($grab('~<header class="top">.*?</header>~s')),
        'footer' => $abs($grab('~<footer>.*?</footer>~s')),
        'mnav' => $abs($grab('~<nav class="mobile-nav".*?</nav>~s')),
        'menu' => $abs($grab('~<dialog id="site-menu".*?</dialog>~s'))];
    return $c;
}
function city_shell(array $o): void {
    /* $o: title, desc, canon, img, ld, phone, main, crumbs */
    global $cities, $groups;
    header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-cache');
    $ch = site_chrome(); $p = $o['phone']; $ldj = json_encode(['@context' => 'https://schema.org'] + $o['ld'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    /* превью ссылки в мессенджерах: фирменная карточка города (tools/og_cards.py), иначе общая */
    $og = '/assets/images/og/og-' . (is_file(__DIR__ . '/assets/images/og/og-' . $o['img'] . '.jpg') && empty($o['ogMain']) ? $o['img'] : 'main') . '.jpg';
    $img = '/assets/images/cities/' . (is_file(__DIR__ . '/assets/images/cities/' . $o['img'] . '.jpg') ? $o['img'] : 'vladivostok');
    /* шапка: «Города» отмечен, телефон — города */
    $head = preg_replace('~(<a href="/cities/")~', '$1 class="active" aria-current="page"', $ch['header'], 1);
    if ($p) {
        $city = preg_replace('~,.*$~u', '', (string)$p['label']);
        $head = preg_replace('~<a class="header-phone" href="[^"]*" aria-label="[^"]*">(.*?)<span>[^<]*</span></a>~s', '<a class="header-phone" href="' . h($p['href']) . '" aria-label="Позвонить: ' . h($city) . ', ' . h($p['value']) . '">$1<span>' . h($p['value']) . '</span></a>', $head, 1);
        $head = preg_replace('~(<div class="header-contact-meta"><span>)[^<]*(</span>)~u', '${1}' . h($city) . '$2', $head, 1);
    }
    $foot = $ch['footer'];
    $crumbs = ''; if (!empty($o['crumbs'])) { $l = []; foreach ($o['crumbs'] as [$t, $u]) $l[] = $u ? '<a href="' . h($u) . '">' . h($t) . '</a>' : '<span aria-current="page">' . h($t) . '</span>'; $crumbs = '<nav class="city-crumbs" aria-label="Вы здесь"><div class="city-wrap">' . implode(' <span aria-hidden="true">›</span> ', $l) . '</div></nav>'; }
    echo '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1c3b7d">'
      . '<title>' . h($o['title']) . '</title><meta name="description" content="' . h($o['desc']) . '"><link rel="canonical" href="' . h($o['canon']) . '">'
      . '<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="' . h($o['title']) . '"><meta property="og:description" content="' . h($o['desc']) . '"><meta property="og:url" content="' . h($o['canon']) . '"><meta property="og:image" content="' . SITE . $og . '"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:site_name" content="Анонимные Алкоголики Приморского края"><meta name="twitter:card" content="summary_large_image">'
      . '<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">' . $ch['css'] . '<link rel="stylesheet" href="/assets/styles/cities.css?v=20261224a">'
      . '<script src="/assets/scripts/theme.js?v=20261225a"></script><script src="/assets/scripts/season.js?v=20261231a"></script><script src="/assets/scripts/city-morph.js?v=20261224a"></script>'
      . '<script type="application/ld+json">' . $ldj . '</script><script src="/assets/scripts/metrika.js?v=20270101a" async></script></head>'
      . '<body class="city-site" style="--hero:url(' . $img . '.jpg);--hero-m:url(' . $img . '-m.jpg)">'
      . '<a class="city-skip" href="#city-main">Перейти к содержимому</a>'
      . $head . $crumbs . '<main id="city-main">' . $o['main'] . '</main>' . $foot . $ch['mnav'] . $ch['menu']
      . '<script src="/assets/scripts/city-page.js?v=20261224a" defer></script></body></html>';
    exit;
}
/* миниатюра фото: открывает просмотр всех фото группы (листание, свайпы, закрытие свайпом вниз — city-page.js) */
function photo_btn(array $g, int $i, string $more = ''): string {
    $all = array_values(array_map(fn($p) => preg_match('~^https?://~', (string)$p) ? (string)$p : '/' . ltrim((string)$p, '/'), $g['photos'] ?? []));
    return '<button type="button" class="gph" data-gallery="' . h(json_encode($all, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)) . '" data-i="' . $i . '" data-title="«' . h($g['name']) . '»" aria-label="Открыть фото ' . ($i + 1) . ' из ' . count($all) . '">'
        . '<img src="' . h($all[$i]) . '" alt="Вход к месту собраний группы «' . h($g['name']) . '»" loading="lazy">' . ($more ? '<span class="gph-more">' . $more . '</span>' : '') . '</button>';
}
/* Маршрут к конкретному адресу: ссылка адреса; ссылка группы — только при одном очном адресе; иначе поиск в 2ГИС. */
function route_url(string $k, array $g, array $ads, array $addr, string $city): string {
    $a = $addr[$k] ?? null; if (!$a) return '';
    if (!empty($a['map']) && preg_match('~^https://~', $a['map'])) return $a['map'];
    if (count($ads) === 1 && !empty($g['map']) && preg_match('~^https://~', $g['map'])) return $g['map'];
    return 'https://2gis.ru/search/' . rawurlencode($city . ', ' . implode(',', array_slice(explode(',', $a['address']), 0, 2)));
}
function meeting_row(array $m, array $g, DateTimeImmutable $d, int $ts, array $addr, string $city, string $nameHref = ''): string {
    $nameHref = $nameHref ?: '/gruppa/' . $g['id'] . '/';
    $f = $m['format'] ?? 'in'; $open = is_open($m, $g, $d);
    $x = '<article class="city-meeting" data-start="' . $ts . '" data-format="' . h($f) . '"><time datetime="' . $d->format('Y-m-d') . 'T' . h($m['time']) . ':00+10:00">' . h($m['time']) . '</time><div class="city-meeting-info">'
       . '<h3><a href="' . h($nameHref) . '">«' . h($g['name']) . '»</a></h3>';
    if ($f === 'online') $x .= '<p class="city-muted">Онлайн' . (!empty($m['platform']) ? ', ' . h($m['platform']) : '') . '</p>';
    elseif (!empty($m['address']) && isset($addr[$m['address']])) $x .= '<p class="city-muted">' . h(place($city) . ', ' . $addr[$m['address']]['address']) . '</p>';
    $x .= '<p class="city-format' . ($open ? ' is-open' : '') . '">' . ($open ? 'Открытое' : 'Закрытое') . ' собрание' . ($f === 'hybrid' ? ', очно и онлайн' : '') . '</p>';
    if (in_array('женская', $g['tags'] ?? [], true)) $x .= '<p class="city-meeting-note">Женская группа</p>';
    $note = trim((string)($m['note'] ?? ''));
    if ($note !== '' && !preg_match('~^(открытое|закрытое) собрание\.?$~iu', $note)) $x .= '<p class="city-meeting-note">' . h($note) . '</p>';
    $x .= '</div><div class="city-meeting-actions">';
    if (!empty($m['link']) && preg_match('~^https://~', $m['link'])) $x .= '<a class="city-inline" href="' . h($m['link']) . '" rel="noopener" target="_blank"><span class="mk">Подключиться</span></a>';
    return $x . '</div></article>';
}

/* Карта Приморья: контур из map-primorye.php, точки городов — по координатам ниже.
   Город, добавленный в админке без координат, на карте не появится (в списке — появится). */
const CITY_GEO = ['vladivostok' => [43.115, 131.885, -12, 22, 'end'], 'artem' => [43.355, 132.19, 12, -4, 'start'], 'nakhodka' => [42.82, 132.87, 12, 6, 'start'],
    'ussuriysk' => [43.80, 131.95, 12, 5, 'start'], 'dalnegorsk' => [44.555, 135.565, -12, 5, 'end'], 'bolshoy-kamen' => [43.11, 132.35, 12, 8, 'start'], 'kraskino' => [42.71, 130.79, 12, 6, 'start']];
function primorye_map(array $cities, array $groups): string {
    $m = require __DIR__ . '/map-primorye.php'; $c = cos(deg2rad(43.8)); $pts = '';
    foreach ($cities as $n => $city) {
        $s = slug($n); $cnt = count(array_filter($groups, fn($g) => $g['city'] === $n));
        if (!$cnt || !isset(CITY_GEO[$s])) continue;
        [$lat, $lon, $dx, $dy, $an] = CITY_GEO[$s]; $x = ($lon - 129.55) * $c * 130; $y = (45.75 - $lat) * 130; $r = $cnt > 5 ? 7 : 5;
        $pts .= '<a href="/' . $s . '/" class="mp-pt" aria-label="' . h($n) . ': ' . plural($cnt, 'группа', 'группы', 'групп') . '"><circle cx="' . round($x, 1) . '" cy="' . round($y, 1) . '" r="' . ($r + 7) . '" class="mp-halo"/><circle cx="' . round($x, 1) . '" cy="' . round($y, 1) . '" r="' . $r . '" class="mp-dot"/>'
            . '<text x="' . round($x + $dx, 1) . '" y="' . round($y + $dy, 1) . '" text-anchor="' . $an . '" class="mp-nm">' . h($n) . '</text><text x="' . round($x + $dx, 1) . '" y="' . round($y + $dy + 15, 1) . '" text-anchor="' . $an . '" class="mp-gc">' . plural($cnt, 'группа', 'группы', 'групп') . '</text></a>';
    }
    return '<svg viewBox="0 0 ' . $m['W'] . ' ' . $m['H'] . '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Карта Приморского края: города, где есть группы АА">'
        . '<defs><linearGradient id="mpf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#fff"/><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="mpl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".12" stop-color="#fff"/><stop offset=".88" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        . '<mask id="mpm1"><rect width="100%" height="100%" fill="url(#mpf)"/></mask><mask id="mpm2"><rect width="100%" height="100%" fill="url(#mpl)"/></mask>'
        . '<pattern id="mpd" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#1c3b7d" opacity=".1"/></pattern></defs>'
        . '<g mask="url(#mpm2)"><g mask="url(#mpm1)"><rect width="100%" height="100%" class="mp-sea"/><path d="' . $m['nb'] . '" class="mp-nb"/><path d="' . $m['prim'] . '" class="mp-land"/><path d="' . $m['prim'] . '" fill="url(#mpd)"/></g></g>'
        . '<text x="' . round($m['W'] * .63) . '" y="' . round($m['H'] * .88) . '" class="mp-sea-t">Японское море</text>' . $pts . '</svg>';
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
        $im = is_file(__DIR__ . '/assets/images/cities/' . $s . '-m.jpg') ? $s : 'vladivostok';
        $live = $next && $next[2] <= $now; $na = $next && isset($addr[$next[1]['address']]) ? ', ' . $addr[$next[1]['address']]['address'] : '';
        $cards .= '<li class="city-card city-card-photo"><a class="city-card-ph" href="/' . $s . '/" style="background-image:url(/assets/images/cities/' . $im . '-m.jpg)"><span class="city-card-cnt">' . plural(count($list), 'группа', 'группы', 'групп') . '</span><h2>' . h($n) . '</h2></a>'
            . '<div class="city-card-bd">'
            . ($next ? '<p class="city-card-lbl">Ближайшее собрание</p><p class="city-card-date' . ($live ? ' is-live' : '') . '">' . h(($live ? 'Идёт сейчас' : day_label($next[0], $today)) . ', ' . $next[1]['time']) . '</p><p class="city-card-where">«' . h($groups[$next[1]['group']]['name']) . '»' . h($na) . '</p>'
                : '<p class="city-card-date">Сейчас только онлайн-собрания</p>')
            . '<p class="city-card-groups">' . (count($list) > 1 ? 'Группы: ' : 'Группа: ') . implode(' ', array_map(fn($g) => '<a href="/gruppa/' . h($g['id']) . '/"><span class="mk">' . h($g['name']) . '</span></a>', array_values($list))) . '</p>'
            . '<p class="city-days" aria-label="Дни очных собраний: ' . h(implode(', ', array_map(fn($d) => DAYS[$d], $days))) . '">' . implode('', array_map(fn($d) => '<i' . (in_array($d, $days, true) ? ' class="on"' : '') . ' aria-hidden="true">' . ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][$d] . '</i>', range(1, 7))) . '</p>'
            . '<div class="city-card-actions"><a class="city-inline" href="/' . $s . '/"><span class="mk">Собрания и адреса</span></a>' . ($cp ? '<a class="city-button secondary" href="' . h($cp['href']) . '" aria-label="Позвонить, ' . h($n) . ', ' . h($cp['value']) . '">Позвонить</a>' : '') . '</div></div></li>';
        $ld['itemListElement'][] = ['@type' => 'ListItem', 'position' => ++$i, 'url' => SITE . '/' . $s . '/', 'name' => 'Анонимные Алкоголики ' . v($c['in'] ?? $n)];
    }
    $totG = 0; $totM = 0; $nC = 0; foreach ($cities as $n => $c) { $gl = array_filter($groups, fn($g) => $g['city'] === $n); if (!$gl) continue; $nC++; $totG += count($gl); foreach ($gl as $g) $totM += count($meet[$g['id']] ?? []); }
    $main = '<section class="city-hero city-hero-map"><div class="city-wrap city-map-grid"><div class="city-hero-copy"><h1>Собрания АА в Приморье</h1><p>Выберите свой город на карте или в списке ниже: там расписание на неделю, адреса с подсказкой, как найти вход, и телефон, по которому можно спросить о первой встрече.</p>'
        . '<p class="city-lead-facts">' . plural($nC, 'город', 'города', 'городов') . ', ' . plural($totG, 'группа', 'группы', 'групп') . ', ' . plural($totM, 'собрание', 'собрания', 'собраний') . ' в неделю</p>'
        . '<div class="city-actions"><a class="city-button secondary" href="/#newcomer">Я в первый раз</a><a class="city-inline" href="/#online"><span class="mk">Собрания онлайн</span></a></div></div>'
        . '<div class="city-map">' . primorye_map($cities, $groups) . '</div></div></section>'
        . '<div class="city-wrap city-body" id="goroda"><ul class="city-directory">' . $cards . '</ul>'
        . '<aside class="city-help-strip"><div>Нет собрания рядом? Можно присоединиться из дома или позвонить нам.</div><div class="city-actions"><a class="city-button" href="/#online">Собрания онлайн</a>' . ($phone ? '<a class="city-button secondary" href="' . h($phone['href']) . '">' . h($phone['value']) . '</a>' : '') . '</div></aside></div>';
    city_shell(['title' => 'Анонимные Алкоголики в Приморье — собрания АА по городам', 'desc' => 'Группы Анонимных Алкоголиков в Приморском крае: Владивосток, Артём, Находка, Уссурийск, Дальнегорск, Большой Камень, Краскино. Расписание, адреса, телефоны. Бесплатно и анонимно.',
        'canon' => SITE . '/cities/', 'img' => 'vladivostok', 'ogMain' => true, 'ld' => $ld, 'phone' => $phone, 'main' => $main, 'crumbs' => [['Главная', '/'], ['Города', '']]]);
}

/* ---------- страница города /<slug>/ ---------- */
if (isset($_GET['city'])) {
    $name = null; foreach ($cities as $n => $c) if (slug($n) === $_GET['city']) $name = $n;
    $list = $name ? array_filter($groups, fn($g) => $g['city'] === $name) : [];
    if (!$list) { http_response_code(404); header('Content-Type: text/html; charset=utf-8'); echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Страница не найдена</title><p style="font:18px/1.5 sans-serif;margin:40px">Такой страницы нет. <a href="/cities/">Собрания АА по городам Приморья</a>, <a href="/">Главная</a></p>'; exit; }
    $s = slug($name); $in = $cities[$name]['in'] ?? $name; $where = v($in); $own = city_phone($C, $name, null); $cp = $own ?: $phone;
    $ms = []; foreach ($list as $g) foreach ($meet[$g['id']] ?? [] as $m) $ms[] = $m;
    $today = new DateTimeImmutable('today'); $now = time(); $up = upcoming($ms, $today);
    /* ближайшее очное */
    $next = null; foreach (upcoming(array_filter($ms, fn($m) => ($m['format'] ?? 'in') !== 'online'), $today, 8) as $u) if ($u[2] + 3600 > $now) { $next = $u; break; }
    $nextHtml = $next ? '<div class="city-next-date"><p>Ближайшее очное собрание</p><strong id="next-when">' . h(($next[2] <= $now ? 'Идёт сейчас' : day_label($next[0], $today)) . ', ' . $next[1]['time']) . '</strong></div>'
        . '<div class="city-meeting-info" id="next-info"><h3>«' . h($groups[$next[1]['group']]['name']) . '»</h3><p class="city-muted">' . h(isset($addr[$next[1]['address']]) ? place($name) . ', ' . $addr[$next[1]['address']]['address'] : '') . '</p></div>'
        . '<div class="city-meeting-actions"><a class="city-button secondary" id="next-go" href="/gruppa/' . h($next[1]['group']) . '/">Как пройти</a></div>'
        : '<p>Очных собраний в ближайшие дни нет.</p><a class="city-inline" href="/#online"><span class="mk">Выбрать онлайн-собрание</span></a>';
    /* неделя */
    $week = ''; $cur = null;
    foreach ($up as [$d, $m, $ts]) {
        if ($cur !== $d->format('Y-m-d')) { if ($cur !== null) $week .= '</section>'; $cur = $d->format('Y-m-d'); $week .= '<section class="city-day' . ($cur === $today->format('Y-m-d') ? ' is-today' : '') . '"><h3>' . h(day_label($d, $today)) . '</h3>'; }
        $week .= meeting_row($m, $groups[$m['group']], $d, $ts, $addr, $name);
    }
    if ($cur !== null) $week .= '</section>'; else $week = '<p class="city-muted">В ближайшие семь дней встреч нет. Посмотрите онлайн-собрания.</p>';
    /* онлайн в городе */
    $onl = ''; foreach ($ms as $m) if (($m['format'] ?? 'in') !== 'in' && !empty($m['link'])) $onl .= '<li>«' . h($groups[$m['group']]['name']) . '», ' . mb_strtolower(DAYS[(int)$m['day']]) . ' ' . h($m['time']) . ($m['format'] === 'hybrid' ? ' (очно и онлайн)' : '') . ' — <a href="' . h($m['link']) . '" rel="noopener" target="_blank"><span class="mk">подключиться</span></a></li>';
    /* Ал-Анон в городе */
    $al = ''; foreach ($C['alanon'] ?? [] as $a) if (empty($a['hidden']) && ($a['city'] ?? '') === $name) $al .= '<li>' . h($a['name']) . ', ' . h($a['address']) . ($a['when'] ? ' — ' . h($a['when']) : '') . '</li>';
    /* адреса групп */
    $places = ''; $ld = ['@type' => 'ItemList', 'name' => 'Группы Анонимных Алкоголиков ' . $where, 'itemListElement' => []]; $i = 0;
    foreach ($list as $g) {
        $gm = $meet[$g['id']] ?? []; $ads = array_values(array_unique(array_filter(array_column(array_filter($gm, fn($m) => ($m['format'] ?? 'in') !== 'online'), 'address'))));
        $whenTxt = implode(', ', array_map(fn($m) => mb_strtolower(['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'][(int)$m['day']]) . ' ' . $m['time'] . (($m['format'] ?? 'in') === 'online' ? ' (онлайн)' : ''), $gm));
        $places .= '<article class="city-place-card" id="g-' . h($g['id']) . '"><h3><a href="/gruppa/' . h($g['id']) . '/">«' . h($g['name']) . '»</a>' . (in_array('женская', $g['tags'] ?? [], true) ? ', женская группа' : '') . '</h3>';
        foreach ($ads as $k) if (isset($addr[$k])) $places .= '<p class="addr">' . h(place($name) . ', ' . $addr[$k]['address']) . '</p>' . (!empty($addr[$k]['entrance']) ? '<p class="entry">Как пройти: ' . h($addr[$k]['entrance']) . '</p>' : '') . (count($ads) > 1 ? '<p class="entry"><a class="city-inline" href="' . h(route_url($k, $g, $ads, $addr, $name)) . '" rel="noopener" target="_blank"><span class="mk">Маршрут к этому адресу</span></a></p>' : '');
        if (!$ads) $places .= '<p class="addr">Собрания онлайн</p>';
        $places .= '<p class="when">' . h($whenTxt) . '</p><div class="city-actions">';
        if (count($ads) === 1 && isset($addr[$ads[0]])) $places .= '<a class="city-inline" href="' . h(route_url($ads[0], $g, $ads, $addr, $name)) . '" rel="noopener" target="_blank"><span class="mk">Маршрут в 2ГИС</span></a>';
        if (!empty($g['phone'])) $places .= '<a class="city-inline" href="' . h(tel($g['phone'])) . '"><span class="mk">' . h($g['phone']) . '</span></a>';
        $places .= '<a class="city-inline" href="/gruppa/' . h($g['id']) . '/"><span class="mk">Страница группы</span></a></div>';
        if (!empty($g['photos'][0])) $places .= '<div class="city-place-ph">' . photo_btn($g, 0, count($g['photos']) > 1 ? 'ещё ' . (count($g['photos']) - 1) . ' фото' : '') . '</div>';
        $places .= '</article>';
        $ld['itemListElement'][] = ['@type' => 'ListItem', 'position' => ++$i, 'item' => place_ld($g, $gm, $addr)];
    }
    $other = ''; foreach ($cities as $n => $c) if ($n !== $name && array_filter($groups, fn($g) => $g['city'] === $n)) $other .= '<li><a href="/' . slug($n) . '/"><span class="mk">' . h($n) . '</span></a></li>';
    $cnt = count($ms); $Where = mb_strtoupper(mb_substr($where, 0, 1)) . mb_substr($where, 1);
    $main = '<section class="city-hero"><div class="city-wrap city-hero-copy">'
        . '<h1>Анонимные Алкоголики <span>' . h($where) . '</span></h1>'
        . '<p>Если вы хотите бросить пить, можно начать с одной встречи. Приходите без записи. Участие бесплатное, можно просто послушать.</p>'
        . '<p class="city-lead-facts">' . h($Where) . ' ' . plural(count($list), 'группа', 'группы', 'групп') . ', ' . plural($cnt, 'собрание', 'собрания', 'собраний') . ' в неделю.</p>'
        . '<div class="city-actions"><a class="city-button" href="#sobraniya">Расписание собраний</a><a class="city-button secondary" href="#vpervye">Я в первый раз</a></div></div></section>'
        . '<section class="city-next" aria-label="Ближайшее собрание"><div class="city-wrap city-next-inner">' . $nextHtml . '</div></section>'
        . '<div class="city-wrap city-body"><div class="city-layout">'
        . '<section class="city-panel city-schedule" id="sobraniya"><h2>Расписание на неделю</h2><p class="city-muted">Время владивостокское. Собрание длится около часа.</p><div class="city-results" id="week" data-today="' . $today->format('Y-m-d') . '">' . $week . '</div>'
        . '<details class="city-faq"><summary>Что значит «открытое» или «закрытое»?</summary><p>Открытые собрания доступны всем, в том числе близким. Закрытые — для тех, кто сам хочет бросить пить.</p></details>'
        . (!empty($S['verified']) ? '<p class="city-data-note">Расписание сверено: ' . h($S['verified']) . '</p>' : '') . '</section>'
        . '<div class="city-side">'
        . '<section class="city-panel city-first" id="vpervye"><h2>Впервые на собрании?</h2><p>Можно прийти за десять минут и сказать, что вы здесь впервые. Участники подскажут, куда пройти.</p>'
        . '<details class="city-faq"><summary>Что будет на встрече?</summary><p>Участники по очереди делятся опытом трезвой жизни. Говорить не обязательно, можно просто послушать.</p></details>'
        . '<details class="city-faq"><summary>Нужно ли платить или называть фамилию?</summary><p>Нет. Участие бесплатное, можно представиться любым именем. Участники берегут анонимность друг друга.</p></details>'
        . '<details class="city-faq"><summary>Можно ли прийти с близким?</summary><p>Да, на открытое собрание. Для родственников есть отдельные семейные группы Ал-Анон.</p></details>'
        . '<a class="city-inline" href="/#newcomer"><span class="mk">Подробнее о первой встрече</span></a></section>'
        . '<section class="city-panel city-contact"><h2>Хотите сначала поговорить?</h2><p>' . ($own ? 'Ответит участник АА. Можно спросить, какую встречу выбрать и как найти вход.' : 'Позвоните на телефон АА во Владивостоке: там подскажут, как связаться с местной группой.') . '</p>'
        . ($cp ? '<a class="city-button" href="' . h($cp['href']) . '">' . h($cp['value']) . '</a>' : '') . '</section>'
        . '</div></div>'
        . '<div class="city-more">'
        . '<section class="city-panel city-online"><h2>Собрания онлайн</h2><p class="city-muted">Если удобнее из дома, каждый день есть собрания по ссылке.</p>' . ($onl ? '<ul class="city-family">' . $onl . '</ul>' : '') . '<a class="city-inline" href="/#online"><span class="mk">Все онлайн-собрания</span></a></section>'
        . '<section class="city-panel city-family"><h2>Если пьёт близкий</h2><p>Помощь есть и для родственников: семейные группы Ал-Анон.</p>' . ($al ? '<ul>' . $al . '</ul>' : '') . '<a class="city-inline" href="/#family"><span class="mk">Подробнее для близких</span></a></section>'
        . '</div>'
        . '<h2 class="city-section-title">Другие города Приморья</h2><ul class="city-other">' . $other . '<li><a href="/cities/"><span class="mk">Все города Приморья</span></a></li></ul></div>';
    $gdesc = []; foreach ($list as $g) { $gm = $meet[$g['id']] ?? []; if (!$gm) continue; $m0 = $gm[0]; $gdesc[] = '«' . $g['name'] . '» — ' . implode(', ', array_unique(array_map(fn($m) => mb_strtolower(['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'][(int)$m['day']]) . ' ' . $m['time'], array_slice($gm, 0, 3)))) . (isset($addr[$m0['address'] ?? '']) ? ', ' . $addr[$m0['address']]['address'] : ''); }
    $gtxt = count($gdesc) <= 3 ? ' ' . implode('; ', $gdesc) . '.' : ' ' . plural(count($list), 'группа', 'группы', 'групп') . ', ' . plural($cnt, 'собрание', 'собрания', 'собраний') . ' в неделю.';
    city_shell(['title' => 'Анонимные Алкоголики (АА) ' . $where . ' — адреса групп, расписание собраний и телефон',
        'desc' => 'Расписание собраний и адреса групп Анонимных Алкоголиков ' . $where . '.' . $gtxt . ($cp ? ' Телефон: ' . $cp['value'] . '.' : '') . ' Бесплатно и анонимно.',
        'canon' => SITE . '/' . $s . '/', 'img' => $s, 'ld' => $ld, 'phone' => $cp, 'main' => $main, 'crumbs' => [['Главная', '/'], ['Города', '/cities/'], [$name, '']]]);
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
    foreach (upcoming($ms, $today, 7) as [$d, $m, $ts]) {
        if ($cur !== $d->format('Y-m-d')) { if ($cur !== null) $rows .= '</section>'; $cur = $d->format('Y-m-d'); $rows .= '<section class="city-day' . ($cur === $today->format('Y-m-d') ? ' is-today' : '') . '"><h3>' . h(day_label($d, $today)) . '</h3>'; }
        $rows .= meeting_row($m, $g, $d, $ts, $addr, $name, '/gruppa/' . $g['id'] . '/');
    }
    if ($cur !== null) $rows .= '</section>';
    $where = '';
    $atWhen = fn($k) => implode(', ', array_map(fn($m) => mb_strtolower(['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'][(int)$m['day']]) . ' ' . $m['time'], array_filter($ms, fn($m) => ($m['address'] ?? '') === $k && ($m['format'] ?? 'in') !== 'online')));
    foreach ($ads as $k) if (isset($addr[$k])) $where .= '<p class="addr">' . h(place($name) . ', ' . $addr[$k]['address']) . '</p>' . (count($ads) > 1 ? '<p class="entry">Здесь собрания: ' . h($atWhen($k)) . '</p>' : '') . (!empty($addr[$k]['entrance']) ? '<p class="entry">Как пройти: ' . h($addr[$k]['entrance']) . '</p>' : '') . (count($ads) > 1 ? '<p class="entry"><a class="city-inline" href="' . h(route_url($k, $g, $ads, $addr, $name)) . '" rel="noopener" target="_blank"><span class="mk">Маршрут к этому адресу</span></a></p>' : '');
    if (!$ads) $where = '<p class="addr">Собрания онлайн</p>';
    $act = '<div class="city-actions">' . (count($ads) === 1 && isset($addr[$ads[0]]) ? '<a class="city-button" href="' . h(route_url($ads[0], $g, $ads, $addr, $name)) . '" rel="noopener" target="_blank">Маршрут в 2ГИС</a>' : '');
    $links = array_values(array_unique(array_filter(array_column($ms, 'link'), fn($u) => preg_match('~^https://~', (string)$u))));
    foreach ($links as $i => $u) $act .= '<a class="city-button" href="' . h($u) . '" rel="noopener" target="_blank">' . (count($links) > 1 ? 'Подключиться / ' . ($i + 1) : 'Подключиться онлайн') . '</a>';
    foreach (array_filter(array_map('trim', explode(',', (string)($g['phone'] ?? '')))) as $ph) $act .= '<a class="city-button secondary" href="' . h(tel($ph)) . '">Позвонить: ' . h($ph) . '</a>';
    if (!empty($g['channel']) && preg_match('~^https://~', $g['channel'])) $act .= '<a class="city-button secondary" href="' . h($g['channel']) . '" rel="noopener" target="_blank">' . (preg_match('~t\.me/~', $g['channel']) ? 'Канал группы в Telegram' : (preg_match('~max\.ru~', $g['channel']) ? 'Чат группы в MAX' : 'Канал группы')) . '</a>';
    $act .= '</div>';
    $plat = array_values(array_unique(array_filter(array_column($ms, 'platform'))));
    if ($plat) $act .= '<p class="city-muted">Онлайн: ' . h(implode(' / ', $plat)) . '</p>';
    if (!empty($g['onlineNote'])) $act .= '<p class="city-muted">' . h($g['onlineNote']) . '</p>';
    $about = ''; foreach ($g['about'] ?? [] as $pp) if (trim((string)$pp) !== '') $about .= '<p>' . h($pp) . '</p>';
    $photos = ''; $np = count($g['photos'] ?? []); for ($k = 0; $k < min(4, $np); $k++) $photos .= photo_btn($g, $k, $k === 3 && $np > 4 ? '+' . ($np - 4) : '');
    $main = '<section class="city-hero city-hero-group"><div class="city-wrap city-hero-copy">'
        . '<h1>Группа «' . h($g['name']) . '»</h1><p>Анонимные Алкоголики ' . h(v($in)) . (in_array('женская', $g['tags'] ?? [], true) ? ', женская группа' : '') . '</p></div></section>'
        . '<div class="city-wrap city-body"><div class="city-layout">'
        . '<section class="city-panel city-schedule" id="sobraniya"><h2>Где и когда</h2><div class="city-group-where">' . $where . $act . '</div>'
        . ($photos ? '<div class="city-group-photos">' . $photos . '</div>' : '')
        . '<h3 class="city-subtitle">Ближайшая неделя</h3><div class="city-results" id="week" data-today="' . $today->format('Y-m-d') . '">' . ($rows ?: '<p class="city-muted">Собраний в ближайшую неделю нет.</p>') . '</div>'
        . '<p class="city-data-note">Время владивостокское. Собрание длится около часа.</p>' . ($about ? '<div class="city-group-about">' . $about . '</div>' : '') . '</section>'
        . '<div class="city-side">'
        . '<section class="city-panel city-first" id="vpervye"><h2>Впервые на собрании?</h2><p>Можно прийти за десять минут и сказать, что вы здесь впервые. Участие бесплатное, говорить не обязательно.</p><a class="city-inline" href="/#newcomer"><span class="mk">Как проходит первая встреча</span></a></section>'
        . '<section class="city-panel city-contact"><h2>Хотите сначала поговорить?</h2><p>Ответит участник АА: подскажет, как найти вход и какую встречу выбрать.</p>' . ($cp ? '<a class="city-button" href="' . h($cp['href']) . '">' . h($cp['value']) . '</a>' : '') . '</section>'
        . '<section class="city-panel"><h2>Другие группы</h2><p>Все собрания и адреса ' . h(v($in)) . ' — на странице города.</p><a class="city-inline" href="/' . $s . '/"><span class="mk">АА ' . h(v($in)) . '</span></a></section>'
        . '</div></div></div>';
    city_shell(['title' => 'Группа АА «' . $g['name'] . '» — ' . $name . ($first ? ', ' . $first['address'] : '') . ' | Анонимные Алкоголики',
        'desc' => 'Группа Анонимных Алкоголиков «' . $g['name'] . '», ' . place($name) . ($first ? ', ' . $first['address'] : '') . '. Расписание собраний, как пройти. Бесплатно и анонимно.',
        'canon' => SITE . '/gruppa/' . $g['id'] . '/', 'img' => $s, 'ld' => place_ld($g, $ms, $addr), 'phone' => $cp, 'main' => $main, 'crumbs' => [['Главная', '/'], ['Города', '/cities/'], [$name, '/' . $s . '/'], ['«' . $g['name'] . '»', '']]]);
}
header('Location: ' . SITE . '/', true, 302);
