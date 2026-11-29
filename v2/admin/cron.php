<?php
/* Плановое обновление «Размышлений на каждый день» на сервере.
 * Запуск только из Crontab хостинга:  php ~/wordpress_3/public_html/v2/admin/cron.php
 * Берёт content/readings.json из репозитория (его каждые 3 часа обновляет бот GitHub)
 * и заменяет серверную копию, только если в новой не меньше дней. Остальные данные не трогает.
 */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';

const READINGS_URL = 'https://raw.githubusercontent.com/ysbkr9n5dz-dev/AA-Primorye/main/v2/content/readings.json';

function count_days($d): int {
    if (!is_array($d)) return 0;
    $list = $d['days'] ?? $d['items'] ?? $d;
    return is_array($list) ? count($list) : 0;
}

$ctx = stream_context_create(['http' => ['timeout' => 60, 'user_agent' => 'aa-v2-cron']]);
$raw = @file_get_contents(READINGS_URL, false, $ctx);
if ($raw === false || $raw === '') { fwrite(STDERR, "readings: не скачалось\n"); exit(1); }
$new = json_decode($raw, true);
if (!is_array($new)) { fwrite(STDERR, "readings: битый JSON\n"); exit(1); }

$cur = is_file(content_path('readings')) ? json_decode((string)file_get_contents(content_path('readings')), true) : null;
$nNew = count_days($new); $nCur = count_days($cur);
if ($nNew < $nCur) { echo "readings: в репозитории $nNew дней, на сервере $nCur — оставляю серверные\n"; exit(0); }
if ($cur !== null && sha1(json_encode($cur)) === sha1(json_encode($new))) { echo "readings: без изменений ($nCur)\n"; exit(0); }

atomic_write(content_path('readings'), $raw);
build_bundle();
log_event('cron', 'обновлены размышления', "$nCur → $nNew");
echo "readings: обновлено $nCur → $nNew\n";
