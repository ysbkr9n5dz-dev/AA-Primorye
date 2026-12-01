<?php
/* Онлайн-собрания ДОРИ (aadori.ru) для раздела «Онлайн-собрания».
   Берёт их календарь, кэширует на 3 часа, отдаёт только название, платформу, время (Владивосток)
   и ссылку на карточку собрания на aadori.ru. Ссылки на конференции и пароли НЕ копируются. */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=600');
$cache = __DIR__ . '/content/.dori-cache.json';
if (is_file($cache) && time() - filemtime($cache) < 3 * 3600) { readfile($cache); exit; }

$msk = new DateTimeZone('Europe/Moscow'); $vl = new DateTimeZone('Asia/Vladivostok');
$from = (new DateTime('now', $msk))->modify('-1 day')->format('Y-m-d');
$to = (new DateTime('now', $msk))->modify('+8 days')->format('Y-m-d');
$url = 'https://aadori.ru/wp-admin/admin-ajax.php?action=eventorganiser-fullcal&start=' . $from . '&end=' . $to . '&timeformat=H:i';
$ctx = stream_context_create(['http' => ['timeout' => 15, 'header' => "User-Agent: aa25.ru schedule\r\n"]]);
$raw = @file_get_contents($url, false, $ctx);
$src = $raw ? json_decode($raw, true) : null;
if (!is_array($src)) { if (is_file($cache)) { readfile($cache); exit; } echo '{"updated":null,"items":[]}'; exit; }

$names = ['Яндекс-Телемост' => 'Телемост', 'Яндекс Телемост' => 'Телемост', 'Телемост' => 'Телемост', 'MAX' => 'MAX', 'МАХ' => 'MAX',
          'Контур.Толк' => 'Контур.Толк', 'Контур' => 'Контур.Толк', 'Zoom' => 'Zoom', 'Keet' => 'Keet', 'Телеграм' => 'Telegram', 'Telegram' => 'Telegram'];
$items = [];
foreach ($src as $e) {
    $title = html_entity_decode((string)($e['title'] ?? ''), ENT_QUOTES, 'UTF-8');
    $link = (string)($e['url'] ?? '');
    if ($title === '' || !preg_match('~^https://aadori\.ru/~', $link) || empty($e['start'])) continue;
    $plat = '';
    if (preg_match('~\(([^)]*)\)\s*$~u', $title, $m)) {
        foreach ($names as $k => $v) if (mb_stripos($m[1], $k) !== false) { $plat = $v; break; }
        $title = trim(preg_replace('~\s*\([^)]*\)\s*$~u', '', $title));
    }
    try { $s = new DateTime((string)$e['start'], $msk); $f = new DateTime((string)($e['end'] ?? $e['start']), $msk); } catch (Exception $x) { continue; }
    $s->setTimezone($vl); $f->setTimezone($vl);
    $items[] = ['t' => mb_substr($title, 0, 80), 'p' => $plat, 's' => $s->format('Y-m-d\TH:i'), 'e' => $f->format('Y-m-d\TH:i'), 'u' => $link];
}
usort($items, fn($a, $b) => strcmp($a['s'], $b['s']));
$out = json_encode(['updated' => (new DateTime('now', $vl))->format('Y-m-d\TH:i'), 'items' => $items], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
@file_put_contents($cache, $out, LOCK_EX);
echo $out;
