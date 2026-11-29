<?php
/* Плановое пополнение «Ежедневных размышлений» на сервере.
 * Запуск из Crontab хостинга (раз в час):  php ~/wordpress_3/public_html/v2/admin/cron.php
 * Добавляет дни из content/readings-*.json (внесённые вручную) и берёт новые дни прямо с aa25.ru (WordPress на этом же хостинге) и добавляет их
 * в content/readings.json. Уже собранные дни никогда не удаляет и не портит.
 * Когда за год соберутся все 366 дней, задачу можно выключить: сайт станет
 * полностью независимым от публикаций aa25.ru.
 */
declare(strict_types=1);
if (PHP_SAPI !== 'cli' && !defined('AA_CRON_OK')) { http_response_code(404); exit; }
require __DIR__ . '/lib.php';

const SOURCE = 'https://aa25.ru/wp-json/wp/v2/posts?per_page=100&_fields=title,content,link,date&orderby=date&order=desc';
const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];

$file = content_path('readings');
$archive = is_file($file) ? (json_decode((string)file_get_contents($file), true) ?: []) : [];
$before = count($archive); $added = 0;

// 1. Дни, внесённые вручную (content/readings-*.json), — добавляются, если их ещё нет
foreach (glob(CONTENT_DIR . '/readings-*.json') ?: [] as $extraFile) {
    foreach ((json_decode((string)file_get_contents($extraFile), true) ?: []) as $key => $post) {
        if (preg_match('/^\d{2}-\d{2}$/', (string)$key) && !isset($archive[$key])) { $archive[$key] = $post; $added++; }
    }
}

// 2. Новые дни с aa25.ru (если сайт отвечает)
$ctx = stream_context_create(['http' => ['timeout' => 60, 'user_agent' => 'aa-v2-cron']]);
$raw = @file_get_contents(SOURCE, false, $ctx);
$posts = $raw ? json_decode($raw, true) : null;
if (!is_array($posts)) { echo "readings: aa25.ru не ответил, беру только свои файлы\n"; $posts = []; }
$seen = [];
$re = '/^(\d{1,2})\s+(' . implode('|', MONTHS) . ')$/u';
foreach ($posts as $post) {
    $title = mb_strtolower(trim(html_entity_decode(strip_tags((string)($post['title']['rendered'] ?? '')), ENT_QUOTES, 'UTF-8')));
    if (!preg_match($re, $title, $m)) continue;
    if (trim(strip_tags((string)($post['content']['rendered'] ?? ''))) === '') continue;
    $key = sprintf('%02d-%02d', array_search($m[2], MONTHS, true) + 1, (int)$m[1]);
    if (isset($seen[$key])) continue;          // берём самую свежую публикацию дня
    $seen[$key] = true;
    if (!isset($archive[$key])) $added++;
    $archive[$key] = $post;
}
ksort($archive);
$json = json_encode($archive, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if (is_file($file) && sha1($json) === sha1((string)file_get_contents($file))) { echo "readings: без изменений ($before)\n"; exit(0); }
atomic_write($file, $json);
build_bundle();
log_event('cron', 'размышления', "новых дней: $added, всего: " . count($archive));
echo "readings: новых $added, всего " . count($archive) . "\n";
