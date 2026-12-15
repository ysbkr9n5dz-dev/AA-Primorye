<?php
/* Добавить или заменить одну новость на сервере тем же путём, что и админка
 * (проверка validate_news, копия в admin/private/backups, сборка content.js, запись в журнал).
 *   php news-upsert.php <корень сайта> <новость.json>
 * Запись с тем же id заменяется, новая встаёт первой. */
declare(strict_types=1);
[$_, $root, $file] = $argv + [null, null, null];
if (!$root || !$file) { fwrite(STDERR, "php news-upsert.php <корень сайта> <новость.json>\n"); exit(1); }
$_SERVER['REMOTE_ADDR'] = $_SERVER['REMOTE_ADDR'] ?? 'ssh';
require $root . '/admin/lib.php';
require $root . '/admin/validate.php';
$e = json_decode((string)file_get_contents($file), true);
if (!is_array($e) || empty($e['id'])) { fwrite(STDERR, "В файле нет новости с id\n"); exit(1); }
$news = read_content('news');
$i = null;
foreach ($news as $k => $n) if (($n['id'] ?? '') === $e['id']) $i = $k;
if ($i === null) array_unshift($news, $e); else $news[$i] = $e;
$news = validate_content('news', $news);
write_content('news', $news, 'ssh', ($i === null ? 'добавлена ' : 'изменена ') . $e['id']);
foreach ($news as $n) if ($n['id'] === $e['id']) echo json_encode($n, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), "\n";
