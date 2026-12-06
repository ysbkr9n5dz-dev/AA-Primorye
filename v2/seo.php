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
    $urls = [SITE . '/'];
    foreach ($cities as $n => $c) if (array_filter($groups, fn($g) => $g['city'] === $n)) $urls[] = SITE . '/aa-' . slug($n) . '/';
    foreach ($groups as $id => $g) $urls[] = SITE . '/gruppa/' . $id . '/';
    $urls[] = SITE . '/privacy.html';
    echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
    foreach ($urls as $u) echo '<url><loc>' . h($u) . '</loc><lastmod>' . $mod . '</lastmod></url>' . "\n";
    echo '</urlset>';
    exit;
}

/* ---------- общие куски ---------- */
function meetings_html(array $ms, array $addr, string $city): string {
    $by = []; foreach ($ms as $m) $by[(int)$m['day']][] = $m;
    $o = '<table class="sched"><tbody>';
    foreach (DAYS as $d => $dn) {
        if (empty($by[$d])) continue;
        $cells = [];
        foreach ($by[$d] as $m) {
            $f = $m['format'] ?? 'in';
            $x = '<b>' . h($m['time']) . '</b>';
            if ($f === 'online') $x .= ' онлайн' . (!empty($m['platform']) ? ' (' . h($m['platform']) . ')' : '');
            elseif ($f === 'hybrid') $x .= ' очно и онлайн';
            if (!empty($m['address']) && isset($addr[$m['address']]) && count(array_unique(array_column($ms, 'address'))) > 1) $x .= ' — ' . h(place($city) . ', ' . $addr[$m['address']]['address']);
            if (!empty($m['note'])) $x .= ' <span class="note">' . h($m['note']) . '</span>';
            $cells[] = $x;
        }
        $o .= '<tr><th>' . $dn . '</th><td>' . implode('<br>', $cells) . '</td></tr>';
    }
    return $o . '</tbody></table>';
}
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
function page(string $title, string $desc, string $canon, string $body, array $ld): void {
    header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: public, max-age=600');
    $ldj = json_encode(['@context' => 'https://schema.org'] + $ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    echo '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      . '<title>' . h($title) . '</title><meta name="description" content="' . h($desc) . '"><link rel="canonical" href="' . h($canon) . '">'
      . '<meta property="og:type" content="website"><meta property="og:title" content="' . h($title) . '"><meta property="og:description" content="' . h($desc) . '"><meta property="og:url" content="' . h($canon) . '"><meta property="og:locale" content="ru_RU">'
      . '<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="/assets/styles/fonts.css">'
      . '<style>body{margin:0;font:17px/1.55 "Golos Text",Arial,sans-serif;color:#14202b;background:#f6f8fb}a{color:#1c3b7d}.top{background:#1c3b7d;color:#fff;padding:14px 0}.top a{color:#fff;text-decoration:none;font-weight:600}.w{max-width:860px;margin:0 auto;padding:0 18px}h1{font:600 32px/1.15 Literata,Georgia,serif;color:#1c3b7d;margin:26px 0 10px}h2{font-size:22px;margin:30px 0 8px;color:#1c3b7d}.lead{font-size:18px}.card{background:#fff;border:1px solid #d7e0ea;border-radius:12px;padding:16px 18px;margin:14px 0}.card h3{margin:0 0 4px;font-size:19px}.addr{font-weight:600}.entry,.note{color:#52686d;font-size:15px}.sched{border-collapse:collapse;margin:8px 0;width:100%}.sched th{text-align:left;font-weight:500;color:#52686d;padding:4px 14px 4px 0;vertical-align:top;white-space:nowrap;width:1%}.sched td{padding:4px 0}.btn{display:inline-block;background:#1c3b7d;color:#fff;text-decoration:none;border-radius:8px;padding:10px 16px;font-weight:600;margin:6px 8px 0 0}.btn.line{background:#fff;color:#1c3b7d;border:1.5px solid #1c3b7d}.cities a{margin-right:14px;white-space:nowrap}footer{margin:40px 0 0;padding:22px 0;background:#fff;border-top:1px solid #d7e0ea;font-size:15px;color:#52686d}nav.bc{font-size:14px;margin-top:14px;color:#52686d}</style>'
      . '<script type="application/ld+json">' . $ldj . '</script></head><body>'
      . '<div class="top"><div class="w"><a href="/">Анонимные Алкоголики · Приморский край</a></div></div><main class="w">' . $body . '</main>'
      . '<footer><div class="w">АА — содружество людей, которые помогают друг другу оставаться трезвыми. Участие бесплатное и анонимное. <a href="/privacy.html">Политика конфиденциальности</a></div></footer></body></html>';
    exit;
}
function cities_nav(array $cities, array $groups, string $except = ''): string {
    $l = []; foreach ($cities as $n => $c) if ($n !== $except && array_filter($groups, fn($g) => $g['city'] === $n)) $l[] = '<a href="/aa-' . slug($n) . '/">АА ' . h(v($c['in'] ?? $n)) . '</a>';
    return $l ? '<h2>Другие города Приморья</h2><p class="cities">' . implode(' ', $l) . '</p>' : '';
}
function phone_html(?array $p): string { return $p ? '<p>Информационный телефон АА' . ($p['label'] ? ' (' . h(preg_replace('~,.*$~u', '', $p['label'])) . ')' : '') . ': <a href="' . h($p['href']) . '"><b>' . h($p['value']) . '</b></a>. Звонок анонимный — ответит член АА.</p>' : ''; }

/* ---------- страница города ---------- */
if (isset($_GET['city'])) {
    $name = null; foreach ($cities as $n => $c) if (slug($n) === $_GET['city']) $name = $n;
    $list = $name ? array_filter($groups, fn($g) => $g['city'] === $name) : [];
    if (!$list) { header('Location: ' . SITE . '/#schedule', true, 302); exit; }
    $in = $cities[$name]['in'] ?? $name; $phone = city_phone($C, $name, $phone);
    $cnt = 0; foreach ($list as $g) $cnt += count($meet[$g['id']] ?? []);
    $b = '<nav class="bc"><a href="/">Главная</a> › АА ' . h(v($in)) . '</nav>'
       . '<h1>Анонимные Алкоголики ' . h(v($in)) . '</h1>'
       . '<p class="lead">' . h(mb_strtoupper(mb_substr(v($in), 0, 1)) . mb_substr(v($in), 1)) . ' ' . plural(count($list), 'группа', 'группы', 'групп') . ' Анонимных Алкоголиков, ' . plural($cnt, 'собрание', 'собрания', 'собраний') . ' в неделю. Адреса, как пройти и расписание. Приходить можно без записи, участие бесплатное и анонимное.</p>'
       . phone_html($phone)
       . '<p><a class="btn" href="/?city=' . rawurlencode($name) . '#schedule">Расписание на сайте</a><a class="btn line" href="/#online">Онлайн-собрания</a></p>';
    $ld = ['@type' => 'ItemList', 'name' => 'Группы Анонимных Алкоголиков ' . v($in), 'itemListElement' => []];
    $i = 0;
    foreach ($list as $g) {
        $ms = $meet[$g['id']] ?? []; $ads = array_values(array_unique(array_filter(array_column($ms, 'address'))));
        $b .= '<section class="card"><h3><a href="/gruppa/' . h($g['id']) . '/">Группа «' . h($g['name']) . '»</a></h3>';
        foreach ($ads as $k) if (isset($addr[$k])) $b .= '<div class="addr">' . h(place($name) . ', ' . $addr[$k]['address']) . '</div>' . (!empty($addr[$k]['entrance']) ? '<div class="entry">' . h($addr[$k]['entrance']) . '</div>' : '');
        $b .= meetings_html($ms, $addr, $name) . '</section>';
        $ld['itemListElement'][] = ['@type' => 'ListItem', 'position' => ++$i, 'item' => place_ld($g, $ms, $addr)];
    }
    $b .= '<h2>Как проходит собрание</h2><p>Собрание длится около часа. Участники по очереди делятся опытом, силой и надеждой. Говорить не обязательно — можно просто слушать. Единственное условие членства в АА — желание бросить пить. На закрытые собрания приходят те, у кого есть проблема с алкоголем; на открытые может прийти любой, в том числе родственники.</p>'
       . '<p>Если пьёт близкий человек — есть <a href="/#family">помощь и для родственников</a> (семейные группы Ал-Анон).</p>'
       . cities_nav($cities, $groups, $name);
    page('Анонимные Алкоголики (АА) ' . $name . ' — адреса групп и расписание собраний',
        'АА ' . v($in) . ': ' . plural(count($list), 'группа', 'группы', 'групп') . ' Анонимных Алкоголиков, адреса, как пройти, расписание собраний на неделю. Бесплатно и анонимно.' . ($phone ? ' Телефон: ' . $phone['value'] . '.' : ''),
        SITE . '/aa-' . slug($name) . '/', $b, $ld);
}

/* ---------- страница группы ---------- */
if (isset($_GET['group'])) {
    $g = $groups[(string)$_GET['group']] ?? null;
    if (!$g) { header('Location: ' . SITE . '/#schedule', true, 302); exit; }
    $name = $g['city']; $in = $cities[$name]['in'] ?? $name; $phone = city_phone($C, $name, $phone); $ms = $meet[$g['id']] ?? [];
    $ads = array_values(array_unique(array_filter(array_column($ms, 'address'))));
    $first = $ads && isset($addr[$ads[0]]) ? $addr[$ads[0]] : null;
    $b = '<nav class="bc"><a href="/">Главная</a> › <a href="/aa-' . slug($name) . '/">АА ' . h(v($in)) . '</a> › «' . h($g['name']) . '»</nav>'
       . '<h1>Группа АА «' . h($g['name']) . '», ' . h($name) . '</h1>';
    foreach ($ads as $k) if (isset($addr[$k])) $b .= '<p class="addr">' . h(place($name) . ', ' . $addr[$k]['address']) . '</p>' . (!empty($addr[$k]['entrance']) ? '<p class="entry">Как пройти: ' . h($addr[$k]['entrance']) . '</p>' : '');
    $b .= '<h2>Расписание собраний</h2>' . meetings_html($ms, $addr, $name) . '<p class="note">Время владивостокское. Собрание длится около часа.</p>';
    foreach ($g['about'] ?? [] as $p) if (trim((string)$p) !== '') $b .= '<p>' . h($p) . '</p>';
    if (!empty($g['photos'][0])) $b .= '<p><img src="/' . h(ltrim($g['photos'][0], '/')) . '" alt="Вход к месту собраний группы «' . h($g['name']) . '»" style="max-width:100%;border-radius:10px" loading="lazy"></p>';
    if (!empty($g['phone'])) $b .= '<p>Телефон группы: <a href="tel:' . h(preg_replace('~[^\d+]~', '', $g['phone'])) . '">' . h($g['phone']) . '</a></p>';
    $b .= '<p><a class="btn" href="/?group=' . h($g['id']) . '">Открыть карточку группы</a>' . (!empty($g['map']) ? '<a class="btn line" href="' . h($g['map']) . '" rel="noopener" target="_blank">Маршрут на карте</a>' : '') . '</p>'
       . phone_html($phone)
       . '<p>Другие группы: <a href="/aa-' . slug($name) . '/">все группы АА ' . h(v($in)) . '</a>.</p>' . cities_nav($cities, $groups, $name);
    page('Группа АА «' . $g['name'] . '» — ' . $name . ($first ? ', ' . $first['address'] : '') . ' | Анонимные Алкоголики',
        'Группа Анонимных Алкоголиков «' . $g['name'] . '», ' . place($name) . ($first ? ', ' . $first['address'] : '') . '. Расписание собраний, как пройти. Бесплатно и анонимно.',
        SITE . '/gruppa/' . $g['id'] . '/', $b, place_ld($g, $ms, $addr));
}
header('Location: ' . SITE . '/', true, 302);
